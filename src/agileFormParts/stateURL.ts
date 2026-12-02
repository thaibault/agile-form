// -*- coding: utf-8 -*-
/** @module agileFormParts/stateURL */
'use strict'
/* !
    region header
    [Project page](https://tsickert.com/agile-form)

    Copyright Torben Sickert (info["~at~"]tsickert.com) 16.12.2012

    License
    -------

    This library written by Torben Sickert stands under a creative commons
    naming 4.0 international license.
    See https://creativecommons.org/licenses/by/4.0/deed.de
    endregion
*/
// region imports
import type {Mapping, RecursivePartial} from 'clientnode'
import type {StaticWebComponent} from 'web-component-wrapper/type'

import type {AgileForm} from '../index'
import type {
    AnnotatedInputDomNode, NormalizedConfiguration, StateURL
} from '../type'

import {isPlainObject, mask} from 'clientnode'
// endregion
/**
 * Form properties and methods needed to determine its state url.
 */
export type StateURLForm = Pick<
    AgileForm,
    'inputConfigurations' |
    'isDeterminedStateValueNeeded' |
    'resolvedConfiguration' |
    'self' |
    'urlConfiguration'
>
/**
 * Determines whether the current value state can be derived by a given
 * configuration or has to be saved.
 * @param form - Form instance to determine the state of.
 * @param name - Model name to derive from.
 * @returns A boolean indicating the neediness.
 */
export const isDeterminedStateValueNeeded = (
    form: StateURLForm,
    name: string
): boolean => {
    const domNode: AnnotatedInputDomNode | undefined =
        form.inputConfigurations[name].domNode

    return !(
        // NOTE: Value is not dependent on any interactive item.
        !domNode ||
        // NOTE: Initial value is same as current value.
        domNode.initialValue &&
        domNode.initialValue === form.inputConfigurations[name].value ||
        // NOTE: Default value is same as current value.
        domNode.initialValue === undefined &&
        form.inputConfigurations[name].value === domNode.default ||
        /*
            NOTE: If only a boolean value, we do not have to save an
            explicit or implicit default.
        */
        (
            domNode.default === false &&
            form.inputConfigurations[name].value === false ||
            [null, undefined].includes(domNode.default as null) &&
            [null, undefined].includes(
                form.inputConfigurations[name].value as null
            )
        ) &&
        domNode.type === 'boolean' &&
        /*
            NOTE: If only one possible state exists, we do not have to save
            that state.
        */
        !(
            domNode.selection &&
            (
                Array.isArray(domNode.selection) &&
                domNode.selection.length > 1 ||
                !Array.isArray(domNode.selection) &&
                Object.keys(domNode.selection).length > 1
            )
        )
    )
}
/**
 * Determines current state url.
 * @param form - Form instance to determine the state of.
 * @returns URL.
 */
export const determineStateURL = (form: StateURLForm): StateURL => {
    const parameter: NormalizedConfiguration =
        form.self.normalizeConfiguration(form.urlConfiguration || {})

    if (!isPlainObject(parameter.inputs))
        parameter.inputs = {}

    for (const [name, configuration] of Object.entries(
        form.inputConfigurations
    ))
        if (
            !name.includes('.') &&
            configuration.domNode &&
            (
                configuration.domNode.dirty ||
                /*
                    NOTE: This input seems to have limited input state
                    support, so we have to consider form.
                */
                configuration.domNode.dirty !== false &&
                (
                    configuration.domNode.constructor as
                        unknown as
                        StaticWebComponent
                ).webComponentAdapterWrapped !== 'react'
            )
        ) {
            /*
                NOTE: Initial values derived from existing state url
                shouldn't be a problem because of the prior condition.
            */
            let serializedValue: unknown = null
            let useValue = false

            if (form.isDeterminedStateValueNeeded(name)) {
                serializedValue = configuration.serializer ?
                    configuration.serializer(
                        configuration.value
                    ) :
                    configuration.value
                useValue =
                    JSON.stringify(serializedValue).length <
                    form.resolvedConfiguration
                        .urlConfigurationCharacterLimit
            }

            if (parameter.inputs[name]) {
                const input = parameter.inputs[name]
                if (!input.properties)
                    input.properties = {}

                if (
                    form.inputConfigurations[name].value !==
                        input.properties.value
                )
                    if (useValue)
                        input.properties.value = serializedValue
                    else {
                        delete input.properties.value

                        if (Object.keys(input.properties).length === 0)
                            delete input.properties

                        if (Object.keys(input).length === 0)
                            delete parameter.inputs[name]
                    }
            } else if (useValue && form.isDeterminedStateValueNeeded(name))
                parameter.inputs[name] = {
                    properties: {value: serializedValue}
                }
        }

    if (parameter.evaluations.length === 0)
        delete (parameter as Partial<NormalizedConfiguration>).evaluations

    if (parameter.tag.values.length === 0)
        delete (parameter.tag as Partial<NormalizedConfiguration['tag']>)
            .values
    if (Object.keys(parameter.tag).length === 0)
        delete (parameter as Partial<NormalizedConfiguration>).tag

    // Use only allowed configuration fields.
    const maskedParameter: RecursivePartial<NormalizedConfiguration> =
        mask(parameter, form.resolvedConfiguration.urlConfigurationMask)

    if (
        maskedParameter.inputs &&
        Object.keys(maskedParameter.inputs).length === 0
    )
        delete maskedParameter.inputs

    const result: StateURL = {
        encoded: document.URL, plain: decodeURI(document.URL)
    }
    if (Object.keys(maskedParameter).length) {
        for (const [key, value] of Object.entries(result))
            result[key as keyof StateURL] = (value as string)
                .replace(
                    new RegExp(
                        `\\?${form.resolvedConfiguration.name}=[^&]*&`, 'g'
                    ),
                    '?'
                )
                .replace(
                    new RegExp(
                        `([&?]${form.resolvedConfiguration.name}=[^&]*$)` +
                        `|(&${form.resolvedConfiguration.name}=[^&]*)`,
                        'g'
                    ),
                    ''
                )

        // Ensure normalized urls via recursive property sorting.
        const allKeys: Array<string> = []
        const seenKeys: Mapping<null> = {}
        // First, just determine all available keys.
        JSON.stringify(
            maskedParameter,
            (key: string, value: unknown): unknown => {
                if (!Object.prototype.hasOwnProperty.call(seenKeys, key)) {
                    allKeys.push(key)
                    seenKeys[key] = null
                }

                return value
            }
        )
        allKeys.sort()
        // Now do the real serializing job.
        const value: string = JSON.stringify(maskedParameter, allKeys, '')

        const encodedQueryParameter =
            `${form.resolvedConfiguration.name}=` +
            encodeURIComponent(value)
        const queryParameter =
            `${form.resolvedConfiguration.name}=${value}`

        if (result.plain.includes('?')) {
            if (!(
                result.plain.endsWith('?') || result.plain.endsWith('&')
            )) {
                result.encoded += '&'
                result.plain += '&'
            }
        } else {
            result.encoded += '?'
            result.plain += '?'
        }
        result.encoded += encodedQueryParameter
        result.plain += queryParameter
    }

    return result
}

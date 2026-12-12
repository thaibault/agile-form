// -*- coding: utf-8 -*-
/** @module agileFormParts/configuration */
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
import type {
    Mapping,
    PlainObject,
    RecursiveEvaluateable,
    RecursivePartial
} from 'clientnode'

import type {AgileForm} from '../index'
import type {
    Configuration,
    Evaluation,
    GivenEvaluations,
    GivenNamedEvaluations,
    InputAnnotation,
    InputConfiguration,
    NormalizedConfiguration,
    TargetConfiguration
} from '../type'

import {
    copy,
    extend,
    isObject,
    isPlainObject,
    mask,
    represent,
    UTILITY_SCOPE_NAMES
} from 'clientnode'

import {log} from './environment'
// endregion
/**
 * Form properties and methods needed to resolve its configuration.
 */
export type ConfigurationForm = Pick<
    AgileForm,
    'additionalConfiguration' |
    'baseConfiguration' |
    'configuration' |
    'dynamicConfiguration' |
    'getConfigurationFromURL' |
    'mergeConfiguration' |
    'queryParameters' |
    'resolvedConfiguration' |
    'self' |
    'urlConfiguration'
>
// region static configurations
/**
 * List of generic scope names available in all evaluation environments.
 */
export const BASE_SCOPE_NAMES = [
    'actionResults',

    'determineStateURL',
    'determinedTargetURL',

    'getData',

    'initialResponse',
    'latestResponse',
    'response',

    'submitted',
    'pending',
    'invalid',
    'valid',
    'invalidConstraint',

    'queryParameters',

    'stateMessage',

    'scope',

    ...UTILITY_SCOPE_NAMES
]
/**
 * Default extendable configuration object.
 */
export const DEFAULT_CONFIGURATION: RecursiveEvaluateable<Configuration> =
    {
        actions: {},
        targetActions: {},

        animation: true,
        changedEventNameMapping: {
            button: 'click',
            default: 'change'
        },
        constraints: [],
        data: null,
        debug: false,
        evaluations: [],
        initializeTarget: {
            options: {method: 'GET'},
            url: ''
        },
        inputs: {},
        name: 'aForm',
        offsetInPixel: 85,
        reCaptcha: {
            action: {
                action: 'aForm'
            },
            key: {
                v2: '',
                v3: ''
            },
            secret: '',
            skip: false,
            token: ''
        },
        responseDataWrapperSelector: {
            skipMissingLevel: true,
            path: 'data'
        },
        securityResponsePrefix: `)]}',`,
        selector: {
            groups: '.agile-form__group',
            inputs: `
                button[name], button[data-name],

                file-input, text-input, generic-inputs,
                checkbox-input, slider-input, input,

                select, textarea
            `.replace(/\n+/g, ' ').replace(/  +/g, ' '),
            reCaptchaFallbackInput: '.agile-form__re-captcha-fallback',

            spinner: 'circular-spinner',
            statusMessageBoxes: '.agile-form__status-message',

            submitButtons:
                'button[submit], button[data-submit], [type=submit]',
            clearButtons: 'button[clear], button[data-clear]',
            resetButtons: 'button[reset], button[data-reset], [type=reset]',
            truncateButtons: 'button[truncate], button[data-truncate]'
        },
        showAll: false,
        tag: {
            secret: '',
            values: []
        },
        target: {
            options: {
                body: {__evaluate__: 'targetData'} as
                    unknown as
                    RequestInit['body'],
                cache: 'no-cache',
                /*
                    NOTE: Send user credentials (cookies, basic http
                    authentication, etc.), even for cross-origin calls.
                */
                credentials: 'include',
                headers: {
                    Accept: 'application/json',
                    'Content-Type': 'application/json',
                    'G-Recaptcha-Response': {
                        __evaluate__: 'reCaptcha.token'
                    },
                    'G-Recaptcha-Skip': {
                        __evaluate__: 'reCaptcha.skip'
                    },
                    'G-Recaptcha-Skip-Secret': {
                        __evaluate__: 'reCaptcha.secret '
                    }
                } as unknown as Mapping,
                // NOTE: Not yet supported by chrome: keepalive: keepalive
                method: 'PUT',
                mode: 'cors',
                redirect: 'follow'
            },
            url: ''
        },
        targetData: null,
        urlConfigurationMask: {
            exclude: false,
            include: {
                reCaptcha: {
                    secret: true,
                    skip: true
                },

                tag: true,
                tags: true
            }
        },
        urlConfigurationCharacterLimit: 800,
        version: 1
    }
/**
 * Mapping from input tag names to functions normalizing their values.
 */
export const INPUT_VALUE_MAPPING: Mapping<(value: unknown) => unknown> = {
    'slider-input': (value: unknown): number =>
        typeof value === 'number' ? value : 0
}
/**
 * Mapping model specification keys to their corresponding input field
 * property name (if not equal).
 */
export const SPECIFICATION_TO_PROPERTY_MAPPING: Mapping<{
    invert?: boolean
    name: string
}> = {
    /*
        e.g.:

        nullable: {
            invert: true,
            name: 'required'
        }
    */
}
/**
 * Order of known properties to apply on inputs.
 */
export const KNOWN_PROPERTY_ORDERING = [
    'model',
    'name',
    'type',
    'maximum',
    'minimum',
    'maximumLength',
    'maximum-length',
    'minimumLength',
    'minimum-length',
    'pattern',
    'invertedPattern',
    'inverted-pattern',
    'emptyEqualsNull',
    'empty-equals-null',
    'required',
    'selection',
    'suggestionCreator',
    'suggestion-creator',
    'suggestSelection',
    'suggest-selection',
    'default',
    'initialValue'
]
// endregion
// region resolve configuration
/**
 * Normalizes given url configuration to support deprecated formats.
 * 1. Alias top level configuration key "model" to "inputs".
 * 2. Respect top level property configuration (not having a nested
 *    "properties" key in the input configuration).
 * 3. Alias top level input property configuration "mutable" and "writable"
 *    into properties top level inverted "disabled" configuration.
 * 4. Alias top level input property configuration "nullable" into
 *    properties top level inverted "required" configuration.
 * @param configuration - Configuration object to normalize.
 * @returns Normalized configuration.
 */
export const normalizeURLConfiguration = (
    configuration: PlainObject
): RecursivePartial<Configuration> => {
    const currentConfiguration: PlainObject = copy(configuration)

    // Consolidate aliases for "input" configuration item.
    const inputs: Mapping<RecursivePartial<InputConfiguration>> =
        currentConfiguration.inputs as
            Mapping<RecursivePartial<InputConfiguration>> | undefined ||
        {}
    if (currentConfiguration.model) {
        extend(
            true,
            inputs,
            currentConfiguration.model as
                Mapping<RecursivePartial<InputConfiguration>>
        )

        delete currentConfiguration.model
    }

    /*
        Normalize deprecated top-level input configurations into
        "properties" configuration.
    */
    for (const input of Object.values(inputs)) {
        if (!input.properties)
            input.properties = {}

        for (const key of ['selection', 'value'] as const)
            if (Object.prototype.hasOwnProperty.call(input, key)) {
                (input.properties as InputAnnotation)[
                    key as 'value'
                ] = (input as InputAnnotation)[key as 'value']

                delete (input as {
                    selection?: unknown
                    value?: unknown
                })[key]
            }

        if (Object.prototype.hasOwnProperty.call(input, 'nullable')) {
            (input.properties as InputAnnotation).required =
                !(input as {nullable?: boolean}).nullable

            delete (input as {nullable?: boolean}).nullable
        }

        for (const key of ['mutable', 'writable'] as const)
            if (Object.prototype.hasOwnProperty.call(input, key)) {
                (input.properties as InputAnnotation)
                    .disabled = !(input as {
                        mutable?: boolean
                        writable?: boolean
                    })[key]

                delete (input as {
                    mutable?: boolean
                    writable?: boolean
                })[key]
            }
    }

    if (Object.keys(inputs).length)
        (currentConfiguration as
            unknown as
            {inputs: Mapping<RecursivePartial<InputConfiguration>>}
        ).inputs = inputs

    return currentConfiguration
}
/**
 * Normalizes given evaluations.
 * @param evaluations - Given evaluations to normalize.
 * @returns Normalized evaluations.
 */
export const normalizeEvaluations = (
    evaluations?: GivenEvaluations | null
): Array<Evaluation> => {
    const preEvaluations: Array<GivenNamedEvaluations> = []
    const postEvaluations: Array<GivenNamedEvaluations> = []

    let normalizedEvaluations: Array<Evaluation> = []
    if (Array.isArray(evaluations)) {
        for (const evaluation of evaluations)
            if (Array.isArray(evaluation) && evaluation.length > 1)
                normalizedEvaluations.push([
                    evaluation[0] as string, evaluation[1] as unknown
                ])
            else if (isObject(evaluation))
                normalizedEvaluations = normalizedEvaluations.concat(
                    Object.entries(evaluation)
                )
            else if (evaluations.length > 1) {
                normalizedEvaluations = [
                    evaluations.splice(0, 2) as [string, unknown]
                ]

                break
            }
    } else if (
        isObject(evaluations) && Object.keys(evaluations).length > 0
    ) {
        const namedEvaluationsList = Object.values(evaluations) as
            Array<GivenNamedEvaluations | null>

        if (
            isObject(namedEvaluationsList[0]) &&
            typeof namedEvaluationsList[0].order === 'number' &&
            Object.prototype.hasOwnProperty.call(
                namedEvaluationsList[0], 'evaluations'
            )
        )
            for (const namedEvaluations of namedEvaluationsList)
                if (namedEvaluations && namedEvaluations.order < 0)
                    preEvaluations.push(namedEvaluations)
                else if (namedEvaluations && namedEvaluations.order > 0)
                    postEvaluations.push(namedEvaluations)
                else
                    normalizedEvaluations =
                        normalizeEvaluations(
                            namedEvaluations?.evaluations
                        )
        else
            normalizedEvaluations = Object.entries(evaluations)
    }

    normalizedEvaluations = preEvaluations
        .sort((
            first: GivenNamedEvaluations, second: GivenNamedEvaluations
        ): number => first.order - second.order)
        .map(
            (namedEvaluations: GivenNamedEvaluations): Array<Evaluation> =>
                normalizeEvaluations(
                    namedEvaluations.evaluations
                )
        )
        .flat()
        .concat(normalizedEvaluations)
        .concat(
            postEvaluations
                .sort(
                    (
                        first: GivenNamedEvaluations,
                        second: GivenNamedEvaluations
                    ): number =>
                        first.order - second.order
                )
                .map((namedEvaluations: GivenNamedEvaluations): Array<
                    Evaluation
                > =>
                    normalizeEvaluations(
                        namedEvaluations.evaluations
                    )
                )
                .flat()
        )

    return normalizedEvaluations
}
/**
 * Normalizes given configuration.
 * @param configuration - Configuration object to normalize.
 * @returns Normalized configuration.
 */
export const normalizeConfiguration = (
    configuration: RecursivePartial<Configuration>
): NormalizedConfiguration => {
    const currentConfiguration: RecursivePartial<Configuration> =
        copy(configuration)

    currentConfiguration.evaluations = normalizeEvaluations(
        currentConfiguration.evaluations as GivenEvaluations | undefined
    )

    if (!currentConfiguration.tag)
        currentConfiguration.tag = {values: []}
    if (!currentConfiguration.tag.values)
        currentConfiguration.tag.values = []
    currentConfiguration.tag.values = ([] as Array<string>).concat(
        currentConfiguration.tag.values as Array<string> | string
    )

    // NOTE: We migrate alternate tag option formats.
    if (Object.prototype.hasOwnProperty.call(
        currentConfiguration, 'tags'
    )) {
        currentConfiguration.tag.values =
            currentConfiguration.tag.values.concat((
                currentConfiguration as unknown as {tags: Array<string>}
            ).tags)

        delete currentConfiguration.tags
    }

    return currentConfiguration as NormalizedConfiguration
}
/**
 * Merge a given configuration into a resolved configuration object.
 * @param form - Form instance to merge into.
 * @param configuration - Configuration to merge.
 */
export const mergeConfiguration = (
    form: ConfigurationForm, configuration: RecursivePartial<Configuration>
): void => {
    const normalizedConfiguration: NormalizedConfiguration =
        form.self.normalizeConfiguration(configuration)

    // Merge evaluations.
    normalizedConfiguration.evaluations =
        (form.resolvedConfiguration.evaluations as Array<Evaluation>)
            .concat(normalizedConfiguration.evaluations)

    extend(
        true,
        form.resolvedConfiguration,
        normalizedConfiguration as RecursivePartial<Configuration>
    )
}
/**
 * Resolve and merges configuration sources into a final object.
 * @param form - Form instance to resolve the configuration for.
 */
export const resolveConfiguration = (form: ConfigurationForm): void => {
    form.resolvedConfiguration = form.self.normalizeConfiguration(
        form.self.defaultConfiguration as RecursivePartial<Configuration>
    ) as Configuration

    for (const configuration of [
        form.baseConfiguration,
        form.configuration,
        form.dynamicConfiguration,
        form.additionalConfiguration
    ])
        if (configuration)
            form.mergeConfiguration(configuration)
    /*
        NOTE: We have to determine url parameter after resolving
        configuration to have the final url mask available.
    */
    form.urlConfiguration = form.getConfigurationFromURL()

    if (form.urlConfiguration)
        form.mergeConfiguration(form.urlConfiguration)

    form.resolvedConfiguration.initializeTarget =
        extend(
            true,
            copy(form.resolvedConfiguration.target as TargetConfiguration),
            form.resolvedConfiguration.initializeTarget
        )

    if (form.resolvedConfiguration.debug)
        void log.debug(
            'Got configuration:', represent(form.resolvedConfiguration)
        )
}
/**
 * Top-level configuration keys holding code which must never be given via
 * url since a crafted link could run arbitrary code otherwise.
 */
export const URL_CONFIGURATION_CODE_KEYS = [
    'actions',
    'constraints',
    'evaluations',
    'expressions',
    'targetActions'
] as const
/**
 * Removes all code holding parts from given url configuration: Top-level
 * evaluations, expressions, constraints and actions, every (nested)
 * "...Expression(s)" property and every dynamic data marker ("__evaluate__"
 * and "__execute__").
 * @param configuration - Url configuration to sanitize.
 * @param topLevel - Indicates whether given configuration is the top-level
 * one.
 * @returns Given configuration without code.
 */
export const removeCodeFromURLConfiguration = <Type = unknown>(
    configuration: Type, topLevel = true
): Type => {
    if (Array.isArray(configuration))
        return configuration.map((value: unknown): unknown =>
            removeCodeFromURLConfiguration(value, false)
        ) as Type

    if (!isPlainObject(configuration))
        return configuration

    const result: Mapping<unknown> = {}
    for (const [key, value] of Object.entries(configuration))
        if (!(
            topLevel &&
            (URL_CONFIGURATION_CODE_KEYS as ReadonlyArray<string>)
                .includes(key) ||
            ['__evaluate__', '__execute__'].includes(key) ||
            /Expressions?$/.test(key)
        ))
            result[key] = removeCodeFromURLConfiguration(value, false)

    return result as Type
}
/**
 * Determines configuration by existing url parameter. The parameter has to
 * be valid JSON (as written by "determineStateURL"). It is never evaluated
 * and code holding parts are removed regardless of the configured url mask
 * since a crafted link could run arbitrary code otherwise.
 * @param form - Form instance to determine the url configuration for.
 * @returns Determined configuration or "null" if none could be determined.
 */
export const getConfigurationFromURL = (
    form: ConfigurationForm
): null | RecursivePartial<Configuration> => {
    const parameter: Array<string> | string | undefined =
        form.queryParameters[form.resolvedConfiguration.name]
    if (typeof parameter === 'string') {
        let parsed: unknown
        try {
            parsed = JSON.parse(parameter)
        } catch (error) {
            void log.warn(
                'Error occurred during processing given url parameter',
                `"${form.resolvedConfiguration.name}": ${represent(error)}`
            )

            return null
        }

        if (isPlainObject(parsed))
            return mask(
                removeCodeFromURLConfiguration(
                    form.self.normalizeURLConfiguration(parsed)
                ),
                form.resolvedConfiguration.urlConfigurationMask
            ) as RecursivePartial<Configuration>
    }

    return null
}
// endregion

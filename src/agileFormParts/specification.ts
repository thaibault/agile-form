// -*- coding: utf-8 -*-
/** @module agileFormParts/specification */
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
import type {Mapping} from 'clientnode'

import type {AgileForm} from '../index'
import type {
    AnnotatedDomNode,
    AnnotatedInputDomNode,
    Evaluation,
    GroupSpecification,
    IndicatorFunction,
    InputAnnotation,
    InputConfiguration
} from '../type'

import {
    compile,
    extend,
    represent,
    UTILITY_SCOPE_VALUES
} from 'clientnode'

import {log} from './environment'
// endregion
/**
 * Form properties and methods needed to connect the specification with the
 * content projected dom nodes.
 */
export type SpecificationForm = Pick<
    AgileForm,
    'actionResults' |
    'addSecureEventListener' |
    'applyInputBindings' |
    'connectSpecificationWithDomNodes' |
    'createDependencyMapping' |
    'dependencyMapping' |
    'determinedTargetURL' |
    'determineInputNames' |
    'determineStateURL' |
    'digest' |
    '_evaluationResults' |
    'evaluations' |
    'getData' |
    'groups' |
    'hostDomNode' |
    'initialData' |
    'initialResponse' |
    'inputConfigurations' |
    'inputNames' |
    'invalid' |
    'invalidConstraint' |
    'latestResponse' |
    'lock' |
    'message' |
    'onceSubmitted' |
    'pending' |
    'preCompileConfigurationExpressions' |
    'queryParameters' |
    'registerActionListener' |
    'resolvedConfiguration' |
    'response' |
    'scope' |
    'self' |
    'setGroupSpecificConfigurations' |
    'show' |
    'startBackgroundProcess' |
    'stopBackgroundProcess' |
    'valid'
>
/**
 * Determines action triggering dom nodes to add event listener to.
 * @param form - Form instance to connect with its content projected dom nodes.
 */
export const registerActionListener = (form: SpecificationForm): void => {
    for (const [name, action] of Object.entries(
        form.resolvedConfiguration.actions
    )) {
        action.determinedDomNodes =
            action.domNodes ? [...action.domNodes] : []
        if (action.globalSelectors)
            for (const selector of action.globalSelectors)
                action.determinedDomNodes =
                    action.determinedDomNodes.concat(Array.from(
                        document.documentElement.querySelectorAll(selector)
                    ))
        if (action.localSelectors)
            for (const selector of action.localSelectors)
                action.determinedDomNodes =
                    action.determinedDomNodes.concat(Array.from(
                        form.hostDomNode.querySelectorAll(selector)
                    ))
        else
            action.determinedDomNodes =
                action.determinedDomNodes.concat(Array.from(
                    form.hostDomNode.querySelectorAll(`[action="${name}"]`)
                ))

        action.handler = (event: Event) => {
            void (async (): Promise<void> => {
                if (action.run) {
                    await form.startBackgroundProcess(event)
                    await action.run(event, action)
                    await form.stopBackgroundProcess(event)
                }
            })()
        }

        for (const domNode of action.determinedDomNodes)
            form.addSecureEventListener(
                domNode, action.event || 'click', action.handler
            )
    }
}
/**
 * Forwards all input specifications to their corresponding input node.
 * Observes fields for changes to apply specified inter-constraints between
 * them.
 * @param form - Form instance to connect with its content projected dom nodes.
 */
export const configureContentProjectedElements = async (
    form: SpecificationForm
): Promise<void> => {
    const lockName = 'configureContentProjectedElements'
    await form.lock.acquire(lockName)

    // NOTE: Release lock in any case to not block further renderings.
    try {
        const missingInputs: Mapping<InputConfiguration> =
            await form.connectSpecificationWithDomNodes()

        form.registerActionListener()

        // Configure input components to hide validation states first.
        for (const {domNodes} of Object.values(form.inputConfigurations))
            for (const domNode of domNodes)
                domNode.showInitialValidationState = false

        await form.digest()

        form.preCompileConfigurationExpressions()
        form.setGroupSpecificConfigurations()

        if (Object.keys(missingInputs).length)
            /*
                NOTE: Message node may not be registered yet so do not render
                message directly.
            */
            form.message = (
                'Missing input for expected model name "' +
                `${Object.keys(missingInputs).join('", "')}".`
            )
        form.createDependencyMapping()
        form.applyInputBindings()
    } finally {
        await form.lock.release(lockName)
    }
}
/**
 * Determine all environment variables to run expressions again. We have to
 * do this a second time to include dynamically added inputs in prototyping
 * mode.
 * @param form - Form instance to connect with its content projected dom nodes.
 */
export const determineInputNames = (form: SpecificationForm) => {
    /*
        NOTE: Names have to stay as given since they are used to look up
        their configurations. Compiling expressions with them as scope names
        converts them into valid variable names (e.g. "first-name" can be
        referenced via "firstName").
    */
    form.inputNames = Object.keys(form.inputConfigurations)
        .filter((name: string): boolean => !name.includes('.'))
}
/**
 * Finds all fields and connects them with their corresponding model
 * specification.
 * @param form - Form instance to connect with its content projected dom nodes.
 * @returns An object mapping with missing but specified fields.
 */
export const connectSpecificationWithDomNodes = async (
    form: SpecificationForm
): Promise<Mapping<InputConfiguration>> => {
    const inputCandidates: Array<AnnotatedInputDomNode> =
        Array.from(form.hostDomNode.querySelectorAll(
            form.resolvedConfiguration.selector.inputs
        ))

    const inputs: Array<AnnotatedInputDomNode> = inputCandidates.filter((
        domNode: AnnotatedDomNode
    ): boolean =>
        !inputCandidates.some((
            otherDomNode: AnnotatedInputDomNode
        ): boolean =>
            domNode !== otherDomNode && otherDomNode.contains(domNode)
        )
    )

    // If no input is specified, simply consider all provided inputs.
    const dummyMode: boolean =
        Object.keys(form.resolvedConfiguration.inputs).length === 0
    // Show all inputs in dummy mode.
    if (dummyMode)
        for (const domNode of inputs)
            void form.show(domNode)

    form.inputConfigurations = {}
    for (const [name, configuration] of Object.entries(
        form.resolvedConfiguration.inputs
    ))
        form.inputConfigurations[name] = {
            domNodes: [],
            name,
            properties: {},
            ...configuration as
                Omit<InputConfiguration, 'domNodes' | 'name' | 'properties'>
        }

    const missingInputs: Mapping<InputConfiguration> =
        {...form.inputConfigurations}

    form.determineInputNames()
    form.initialData = {}

    let index = 0
    /*
        Match all found inputs against existing specified fields or load
        not specified input into the specification (model configuration).
    */
    for (const domNode of inputs) {
        const name: null | string =
            domNode.getAttribute('name') ??
            domNode.getAttribute('data-name')

        if (name) {
            if (Object.prototype.hasOwnProperty.call(
                form.inputConfigurations, name
            )) {
                /*
                    Exclusive property for retrieving dom node when a
                    single value is needed. Can be used here (for e.g., via
                    "Object.defineProperty") to control how to aggregate
                    when multiple dom nodes are available.
                */
                form.inputConfigurations[name].domNode = domNode
                form.inputConfigurations[name].domNodes.push(domNode)

                delete missingInputs[name]

                if (
                    form.resolvedConfiguration.debug &&
                    form.inputConfigurations[name].showIfExpression
                )
                    domNode.setAttribute(
                        'title',
                        form.inputConfigurations[name].showIfExpression
                    )
            } else if (name.includes('.'))
                // Found input is a computable field.
                form.inputConfigurations[name] = {
                    /*
                        NOTE: Will depend on all other available model
                        names.
                    */
                    dependsOn: null,
                    domNode,
                    domNodes: [domNode],
                    dynamicExtendExpressions: {value: name},
                    name,
                    properties: {},
                    showIfExpression: name
                }
            else if (dummyMode)
                // Nothing is specified: Prototyping mode.
                form.inputConfigurations[name] = {
                    /*
                        NOTE: Will depend on all other available model
                        names.
                    */
                    dependsOn: null,
                    domNode,
                    domNodes: [domNode],
                    name,
                    properties: {}
                }
            else {
                /*
                    Specification exists but corresponding input couldn't
                    be found.
                */
                form.message =
                    `Given input "${name}" not found in current ` +
                    'configuration. Expected names are: "' +
                    `${form.inputNames.join('", "')}".`

                continue
            }

            const configuration: InputConfiguration =
                form.inputConfigurations[name]

            if (
                domNode.nodeName.includes('-') &&
                Object.prototype.hasOwnProperty.call(
                    configuration.properties, 'value'
                )
            ) {
                /*
                    Interpret configured values as initial values only to
                    be able to respect dom specific configurations also.
                    We will derive the initial value for each input after
                    again when each input has been configured.
                */
                configuration.properties.initialValue =
                    configuration.properties.value

                delete configuration.properties.value
            }

            // Merge dom node and form model configurations.
            if (domNode.externalProperties)
                if (
                    domNode.externalProperties
                        .model?.dynamicExtendExpressions ||
                    domNode.externalProperties.dynamicExtendExpressions
                ) {
                    if (!configuration.dynamicExtendExpressions)
                        configuration.dynamicExtendExpressions = {}

                    extend(
                        true,
                        configuration.dynamicExtendExpressions,
                        domNode.externalProperties
                            .model?.dynamicExtendExpressions ||
                            {},
                        domNode.externalProperties
                            .dynamicExtendExpressions ||
                            {}
                    )
                }

            if (configuration.properties.model) {
                // Do not control "state" from the outside.
                delete configuration.properties.model.state

                if (domNode.externalProperties?.model)
                    // Merge dom node and form model configurations.
                    extend(
                        true,
                        configuration.properties.model,
                        domNode.externalProperties.model
                    )
            }

            /*
                Sort known properties by known interdependencies and
                unknown to ensure deterministic behavior.
            */
            type Key = keyof Partial<InputAnnotation>
            const sortedPropertyNames: Array<Key> =
                (Object.keys(configuration.properties) as Array<Key>)
                    .sort((firstName: Key, secondName: Key): number => {
                        if (firstName === secondName)
                            return 0

                        const firstIndex: number =
                            form.self.knownPropertyOrdering.indexOf(
                                firstName
                            )
                        const secondIndex: number =
                            form.self.knownPropertyOrdering.indexOf(
                                secondName
                            )

                        if (firstIndex === -1 && secondIndex === -1)
                            return firstName < secondName ? -1 : 1

                        return firstIndex === secondIndex ?
                            0 :
                            firstIndex === -1 ?
                                1 :
                                firstIndex < secondIndex ?
                                    -1 :
                                    1
                    })

            // Apply all specified properties to its corresponding node.
            for (const key of sortedPropertyNames)
                if (
                    key === 'model' ||
                    !domNode.externalProperties ||
                    !Object.prototype.hasOwnProperty.call(
                        domNode.externalProperties, key
                    )
                ) {
                    /*
                        NOTE: Explicit input-specific model configuration
                        has higher priority than form specifications.
                    */
                    void log.debug(
                        `Apply form configuration for input "${name}"`,
                        `with property "${key}" and value`,
                        `"${represent(configuration.properties[key])}".`
                    )

                    domNode[key] =
                        configuration.properties[key] as undefined
                } else
                    void log.debug(
                        `Form configuration for input "${name}" with`,
                        `property "${key}" and value "` +
                        represent(configuration.properties[key]) +
                        '" has been shadowed by dom nodes configuration',
                        'value',
                        `"${represent(domNode.externalProperties[key])}".`
                    )

            try {
                /*
                    NOTE: We synchronize input configuration value with dom
                    node value property.
                */
                Object.defineProperty(
                    configuration,
                    'value',
                    {
                        get: (): unknown =>
                            Object.prototype.hasOwnProperty.call(
                                configuration.domNode, 'data-value'
                            ) ?
                                (
                                    configuration.domNode as
                                        unknown as
                                        Mapping<unknown>
                                )['data-value'] :
                                configuration.domNode?.value,
                        set: (value: unknown): void => {
                            const tagName: string =
                                domNode.nodeName.toLowerCase()

                            if (Object.prototype.hasOwnProperty.call(
                                form.self.inputValueMapping, tagName
                            ))
                                value = form.self.inputValueMapping[
                                    tagName
                                ](value)

                            configuration.properties.value = value

                            for (const domNode of configuration.domNodes)
                                if (Object.prototype.hasOwnProperty.call(
                                    configuration.domNode, 'data-value'
                                ))
                                    (domNode as
                                        unknown as
                                        Mapping<unknown>
                                    )['data-value'] = value
                                else
                                    domNode.value = value
                        }
                    }
                )
            } catch {
                // Property seems to already been set.
            }

            // Ensure each input has been fully initialized itself.
            await form.digest()

            /*
                NOTE: We have to determine the initial value again since
                the component usually has initialized itself now. So we
                have to respect changed default or initial value
                configuration again.
            */
            if (
                // Value isn't initialized or untouched.
                (
                    [null, undefined].includes(domNode.value as null) ||
                    domNode.pristine
                ) &&
                // There is no initial value configured yet.
                (
                    [null, undefined].includes(
                        domNode.initialValue as null
                    ) ||
                    [null, undefined].includes(
                        configuration.properties.default as null
                    ) ||
                    (
                        !configuration.properties.model ||
                        [null, undefined].includes(
                            configuration.properties.model.default as null
                        ) &&
                        [null, undefined].includes(
                            configuration.properties.model.value as null
                        )
                    )
                )
            ) {
                configuration.value =
                    configuration.properties.model?.value ??
                    configuration.properties.initialValue ??
                    domNode.initialValue ??
                    configuration.properties.default ??
                    configuration.properties.model?.default

                await form.digest()

                void log.debug(
                    `Derive final initial value for input "${name}" to`,
                    `"${configuration.value as string}".`
                )
            }

            form.initialData[name] = domNode.value
        } else
            form.message =
                `Missing attribute "name" for ${String(index)}. ` +
                'given input.'

        index += 1
    }

    form.determineInputNames()

    /*
        Set all environment variables as dependencies of no explicit
        dependencies are listed.
    */
    for (const configuration of Object.values(form.inputConfigurations))
        if (
            Object.prototype.hasOwnProperty.call(
                configuration, 'dependsOn'
            ) &&
            configuration.dependsOn === null
        )
            configuration.dependsOn = form.inputNames

    return missingInputs
}
/**
 * Finds all groups and connects them with their corresponding compiled
 * show if indicator functions. Additionally, some description will be
 * supplied.
 * @param form - Form instance to connect with its content projected dom nodes.
 */
export const setGroupSpecificConfigurations = (
    form: SpecificationForm
): void => {
    form.groups = []

    const groups: Array<AnnotatedDomNode> = Array.from(
        form.hostDomNode.querySelectorAll(
            form.resolvedConfiguration.selector.groups
        )
    )

    const originalScopeNames: Array<string> =
        form.self.baseScopeNames.concat(
            'shownSubNodes',
            'subNodes',
            'visibility',
            form.evaluations.map(
                (evaluation: Evaluation): string => evaluation[0]
            ),
            form.inputNames
        )

    // Determine all first-level nested groups or input nodes.
    for (const domNode of groups) {
        const candidates: Array<AnnotatedDomNode> = groups.filter((
            otherDomNode: AnnotatedDomNode
        ): boolean =>
            domNode !== otherDomNode && domNode.contains(otherDomNode)
        )

        const specification: GroupSpecification = {
            children: candidates.filter((
                domNode: AnnotatedDomNode
            ): boolean =>
                !candidates.some(
                    (otherDomNode: AnnotatedDomNode): boolean =>
                        otherDomNode !== domNode &&
                        otherDomNode.contains(domNode)
                )
            ),
            showReason: null
        }

        specification.children = specification.children.concat(
            Object.values(form.inputConfigurations)
                .map(({domNodes}): Array<AnnotatedInputDomNode> => domNodes)
                .flat()
                .filter((inputDomNode: AnnotatedInputDomNode): boolean =>
                    domNode.contains(inputDomNode) &&
                    !specification.children.some(
                        (domNode: AnnotatedDomNode): boolean =>
                            domNode.contains(inputDomNode)
                    )
                )
        )

        if (
            domNode.getAttribute('show-if') ||
            domNode.getAttribute('data-show-if')
        ) {
            const code: string = ((
                domNode.getAttribute('show-if') ||
                domNode.getAttribute('data-show-if')
            ) as string)
                .replace(/(#039;)|(&amp;)/g, '&')
                .replace(/<br\/>/g, '')

            let name = 'UNKNOWN'
            if (typeof domNode.getAttribute('data-name') === 'string')
                name = domNode.getAttribute('data-name') as string
            if (typeof domNode.getAttribute('name') === 'string')
                name = domNode.getAttribute('name') as string

            specification.showIfExpression = code

            const {error, scopeNames, templateFunction} =
                compile(code, {scope: originalScopeNames})

            if (error)
                void log.error(
                    'Failed to compile "show-if" group expression',
                    `attribute "${name}": ${error}`
                )
            else
                specification.showIf = ((
                    shownSubNodes: Array<AnnotatedDomNode>,
                    subNodes: Array<AnnotatedDomNode>
                ): boolean => {
                    try {
                        return Boolean(templateFunction(
                            form.actionResults,

                            form.determineStateURL,
                            form.determinedTargetURL,

                            form.getData,

                            form.initialResponse,
                            form.latestResponse,
                            form.response,

                            form.onceSubmitted,
                            form.pending,
                            form.invalid,
                            form.valid,
                            form.invalidConstraint,

                            form.queryParameters,

                            form.message,

                            form.scope,

                            ...UTILITY_SCOPE_VALUES,

                            shownSubNodes,
                            subNodes,
                            subNodes.length === 0 ||
                            shownSubNodes.length > 0,
                            ...form._evaluationResults,
                            ...form.inputNames.map((
                                name: string
                            ): InputConfiguration =>
                                form.inputConfigurations[name]
                            )
                        ))
                    } catch (error) {
                        void log.error(
                            `Failed to evaluate group "${name}" code`,
                            `"${code}" with bound names`,
                            `"${scopeNames.join('", "')}":`,
                            `"${represent(error)}".`
                        )
                    }

                    return false
                }) as IndicatorFunction
        }

        form.groups.push([domNode, specification])
    }

    /*
        NOTE: We have to reverse order to update visibility states on
        bottom-up order since parents visibility states depends on nested
        ones.
    */
    form.groups.reverse()
}
/**
 * Generates a mapping from each field name to their corresponding
 * dependent field names.
 * @param form - Form instance to connect with its content projected dom nodes.
 */
export const createDependencyMapping = (form: SpecificationForm): void => {
    form.dependencyMapping = {}

    for (const [name, configuration] of Object.entries(
        form.inputConfigurations
    )) {
        if (!Object.prototype.hasOwnProperty.call(
            form.dependencyMapping, name
        ))
            form.dependencyMapping[name] = []

        if (configuration.dependsOn)
            for (const dependentName of ([] as Array<string>).concat(
                configuration.dependsOn
            ))
                if (Object.prototype.hasOwnProperty.call(
                    form.dependencyMapping, dependentName
                )) {
                    if (!form.dependencyMapping[dependentName].includes(
                        name
                    ))
                        form.dependencyMapping[dependentName].push(name)
                } else
                    form.dependencyMapping[dependentName] = [name]
    }
}

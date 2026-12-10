// -*- coding: utf-8 -*-
/** @module agileFormParts/submit */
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
import type {EvaluationResult, Mapping, PlainObject} from 'clientnode'

import type {AgileForm} from '../index'
import type {
    AnnotatedDomNode,
    AnnotatedInputDomNode,
    FormResponse,
    InputConfiguration,
    ResponseResult,
    TargetConfiguration
} from '../type'

import {
    copy,
    evaluate,
    evaluateAsyncDynamicData,
    evaluateDynamicData,
    evaluateSelector,
    isObject,
    represent,
    UTILITY_SCOPE_VALUES
} from 'clientnode'

import {log} from './environment'
// endregion
/**
 * Form properties and methods needed to collect, validate and send its data.
 */
export type SubmitForm = Pick<
    AgileForm,
    'actionResults' |
    'determineConfigurationEvaluationScope' |
    'determinedTargetURL' |
    'determineStateURL' |
    'doRequest' |
    'getData' |
    'handleInvalidSubmittedInput' |
    'handleUnsuccessfulSentRequest' |
    'handleValidSentData' |
    'handleValidSubmittedInput' |
    'hostDomNode' |
    'initialResponse' |
    'inputConfigurations' |
    'inputNames' |
    'invalid' |
    'invalidConstraint' |
    'latestResponse' |
    'mapTargetNames' |
    'message' |
    'onceSubmitted' |
    'pending' |
    'queryParameters' |
    'reCaptchaFallbackInput' |
    'reCaptchaFallbackRendered' |
    'reCaptchaPromise' |
    'resetAllHiddenNonPersistentInputs' |
    'resetInput' |
    'resolvedConfiguration' |
    'resolveTargetAction' |
    'response' |
    'runEvaluations' |
    'scope' |
    'scrollAndFocus' |
    'self' |
    'setAttribute' |
    'startBackgroundProcess' |
    'stopBackgroundProcess' |
    'submitButtons' |
    'submitted' |
    'triggerEvent' |
    'updateMessageBox' |
    'updateReCaptchaFallbackToken' |
    'updateReCaptchaToken' |
    'valid'
>
/**
 * Sets all hidden non-persistent input fields to their initial value.
 * @param form - Form instance to submit.
 * @returns A promise resolving to nothing.
 */
export const resetAllHiddenNonPersistentInputs = async (
    form: SubmitForm
): Promise<void> => {
    for (const [name, configuration] of Object.entries(
        form.inputConfigurations
    ))
        if (
            !configuration.shown &&
            configuration.valuePersistence !== 'persistent'
        )
            await form.resetInput(name)
}
/**
 * Retrieves current raw data from given input fields and retrieves invalid
 * fields.
 * @param form - Form instance to submit.
 * @returns An object containing raw data and a list of invalid input
 * fields.
 */
export const getData = (form: SubmitForm): ResponseResult => {
    const data: Mapping<unknown> = {}
    const invalidInputNames: Array<string> = []

    for (const [name, configuration] of Object.entries(
        form.inputConfigurations
    ))
        if (!name.includes('.')) {
            const value: unknown =
                configuration.transformer ?
                    configuration.transformer(configuration.value) :
                    configuration.value

            if (configuration.shown && configuration.domNode?.invalid)
                invalidInputNames.push(name)

            if (name && ![null, undefined].includes(value as null))
                if (
                    typeof value === 'object' &&
                    Object.prototype.hasOwnProperty.call(
                        configuration, 'dataMapping'
                    )
                ) {
                    const scope: Mapping<unknown> = {
                        ...value,
                        data,
                        inputConfigurations: form.inputConfigurations,
                        name,
                        item: value
                    }

                    if (typeof configuration.dataMapping === 'string') {
                        const evaluated: EvaluationResult = evaluate(
                            configuration.dataMapping, {scope}
                        )

                        if (evaluated.error)
                            throw new Error(evaluated.error)

                        data[name] = evaluated.result
                    } else
                        for (const [subName, expression] of Object.entries(
                            configuration.dataMapping as Mapping
                        )) {
                            const evaluated: EvaluationResult =
                                evaluate(expression, {scope})

                            if (evaluated.error)
                                throw new Error(evaluated.error)

                            data[subName] = evaluated.result
                        }
                } else if (Array.isArray(value))
                    if (value.every((item: unknown): boolean =>
                        isObject(item) &&
                        Object.prototype.hasOwnProperty.call(item, 'value')
                    ))
                        data[name] =
                            value.map((item: {value: unknown}): unknown =>
                                item.value
                            )
                    else
                        data[name] = value
                else
                    data[name] = value
        }

    return {data, invalidInputNames}
}
/**
 * Sets a global validation message and scrolls to the first invalid field.
 * @param form - Form instance to submit.
 * @param _data - Data given by the form.
 * @param invalidInputNames - All currently invalid fields names.
 */
export const handleInvalidSubmittedInput = (
    form: SubmitForm,
    _data: Mapping<unknown>,
    invalidInputNames: Array<string>
) => {
    form.updateMessageBox(
        'The following inputs are invalid "' +
        `${invalidInputNames.join('", "')}".`
    )

    const invalidInputs: Array<AnnotatedInputDomNode> = Array.from(
        form.hostDomNode.querySelectorAll(
            `[name="${invalidInputNames.join('"], [name="')}"]`
        )
    )

    if (invalidInputs.length)
        void form.scrollAndFocus(invalidInputs[0])
}
/**
 * Handle valid sent data and redirects to the corresponding specified
 * target page.
 * @param form - Form instance to submit.
 * @param data - Data given by the form.
 * @param newWindow - Indicates whether action targets should be opened in
 * a new window.
 * @returns Redirection target.
 */
export const handleValidSentData = (
    form: SubmitForm,
    data: Mapping<unknown>,
    newWindow = false
): string => {
    form.triggerEvent(
        'submitSuccessful',
        {reference: {request: data, response: form.response?.data}}
    )

    let fallbackTarget = ''

    form.runEvaluations()

    for (const [name, action] of Object.entries(
        form.resolvedConfiguration.targetActions
    ))
        if (name !== 'initialize')
            if (action.code === 'fallback')
                fallbackTarget = action.target.trim()
            else {
                const target: null | string =
                    form.resolveTargetAction(action, name)

                if (typeof target === 'string') {
                    if (newWindow)
                        window.open(target)
                    else
                        location.href = target

                    return target
                }
            }

    if (fallbackTarget) {
        location.href = fallbackTarget

        return fallbackTarget
    }

    return ''
}
/**
 * Handles invalid sent data by setting a message and tracking resulting
 * events.
 * @param form - Form instance to submit.
 * @param response - Servers response.
 * @param rawData - Data given by the form.
 */
export const handleUnsuccessfulSentRequest = (
    form: SubmitForm,
    response: FormResponse,
    rawData: null | PlainObject
): void => {
    if (response.status === 406)
        // NOTE: We have an invalid e-mail address.
        form.triggerEvent(
            'serverEMailAddressInvalid',
            {reference: {request: rawData, response: response.data}}
        )
    else if ([401, 403].includes(response.status))
        // NOTE: We have an unauthenticated request.
        form.triggerEvent(
            'serverAuthenticationInvalid',
            {reference: {request: rawData, response: response.data}}
        )
    else if (response.status === 420) {
        if (form.updateReCaptchaFallbackToken())
            void form.scrollAndFocus(
                form.reCaptchaFallbackInput as AnnotatedDomNode
            )

        if (form.reCaptchaFallbackRendered)
            // NOTE: We had an unsuccessful re-captcha challenge.
            form.triggerEvent(
                'reCaptchaFallbackCheckFailed',
                {reference: {request: rawData, response: response.data}}
            )
        else
            form.triggerEvent(
                'reCaptchaCheckFailed',
                {reference: {request: rawData, response: response.data}}
            )
    } else if (response.status === 428)
        // NOTE: We have sent an outdated form.
        form.triggerEvent(
            'serverFormOutdated',
            {reference: {request: rawData, response: response.data}}
        )
    else
        // NOTE: Unexpected server error.
        form.triggerEvent(
            'serverUnexpected',
            {reference: {
                request: rawData,
                response: response.data || null
            }}
        )
}
/**
 * Sends a request to provided target configuration and triggers different
 * response-dependent events.
 * @param form - Form instance to submit.
 * @param target - Configuration how to request.
 * @param rawData - Initial data to send, needed for tracking additional
 * information for triggered request.
 * @returns A promise wrapping the response.
 */
export const doRequest = async (
    form: SubmitForm,
    target: TargetConfiguration,
    rawData: null | PlainObject = null
): Promise<null | FormResponse> => {
    // region convert header configuration to header object
    if (Headers as unknown && target.options?.headers) {
        const headers: Headers = new Headers()
        if (!(target.options.headers instanceof Headers))
            for (const [name, header] of Object.entries(
                target.options.headers as Mapping
            ))
                if (
                    ['boolean', 'number', 'string'].includes(
                        typeof header
                    ) &&
                    (typeof header !== 'string' || header.trim())
                )
                    headers.set(name, header)

        target.options.headers = headers
    }
    // endregion

    if (target.options?.body && typeof target.options.body !== 'string')
        target.options.body = JSON.stringify(target.options.body)

    let response: FormResponse

    void form.updateReCaptchaToken()

    try {
        response = await fetch(target.url, target.options || {}) as
            unknown as
            FormResponse
    } catch (error) {
        const statusText: string = represent(error)

        void log.warn(`Could not request "${target.url}" "${statusText}".`)

        response = {
            ...target.options,
            data: {},
            headers: new Headers(),
            ok: false,
            redirected: false,
            status: 0,
            statusText,
            url: target.url
        } as
            unknown as
            FormResponse
    }

    try {
        let responseString: string = await (response).text()
        if (responseString.startsWith(
            form.resolvedConfiguration.securityResponsePrefix
        ))
            responseString = responseString.substring(
                form.resolvedConfiguration.securityResponsePrefix.length
            )

        response.data = JSON.parse(responseString) as PlainObject
        response.data = evaluateSelector(
            form.resolvedConfiguration.responseDataWrapperSelector.path,
            response.data,
            {
                skipMissingLevel:
                    form.resolvedConfiguration
                        .responseDataWrapperSelector
                        .skipMissingLevel
            }
        )
    } catch (error) {
        void log.warn(
            `Given response could not be interpret as json`,
            `"${represent(error)}".`
        )
    }

    if (response.ok && response.data) {
        if (
            response.data.result &&
            [401, 403, 407].includes(response.status)
        )
            // NOTE: We have an unauthenticated request.
            form.triggerEvent(
                'serverAuthenticationInvalid',
                {reference: {
                    request: rawData,
                    response: response.data
                }}
            )

        return response
    }

    form.handleUnsuccessfulSentRequest(response, rawData)

    return null
}
/**
 * Send given data to server und interpret response.
 * @param form - Form instance to submit.
 * @param event - Triggering event object.
 * @param data - Valid data given by the form.
 * @param newWindow - Indicates whether action targets should be opened in
 * a new window.
 * @returns Promise holding nothing.
 */
export const handleValidSubmittedInput = async (
    form: SubmitForm,
    event: Event,
    data: Mapping<unknown>,
    newWindow = false
): Promise<void> => {
    form.triggerEvent('validSubmit', {reference: data})
    // region prepare request
    form.runEvaluations()

    form.resolvedConfiguration.data = data
    form.resolvedConfiguration.targetData = form.mapTargetNames(data)

    const evaluationOptions =
        {scope: form.determineConfigurationEvaluationScope()}
    const target: null | TargetConfiguration =
        await evaluateAsyncDynamicData(
            evaluateDynamicData(
                copy(form.resolvedConfiguration.target), evaluationOptions
            ),
            evaluationOptions
        )
    // endregion
    if (target.url) {
        form.determinedTargetURL = target.url

        form.latestResponse = form.response = null

        await form.startBackgroundProcess(event)

        // region trigger request
        form.latestResponse =
            form.response =
            await form.doRequest(target, data as PlainObject)
        if (form.response && form.response.ok && form.response.data)
            /*
                NOTE: When redirecting to new page on the current active
                window we can ignore HTML representation updates.
            */
            if (form.handleValidSentData(data, newWindow) && !newWindow)
                /*
                    NOTE: We do not want to show something if a redirection
                    happens in current browser instance.
                */
                return
        // endregion
    } else {
        form.determinedTargetURL = null

        await form.startBackgroundProcess(event)

        if (form.resolvedConfiguration.debug)
            void log.debug('Retrieved data:', represent(data))
    }

    await form.stopBackgroundProcess(event)
}
/**
 * Maps given field names to endpoint's expected ones.
 * @param form - Form instance to submit.
 * @param data - To transform.
 * @returns Resulting transformed data.
 */
export const mapTargetNames = (
    form: SubmitForm,
    data: Mapping<unknown>
): Mapping<unknown> => {
    const result: Mapping<unknown> = {}

    for (const [name, value] of Object.entries(data))
        if (
            Object.prototype.hasOwnProperty.call(
                form.inputConfigurations, name
            ) &&
            Object.prototype.hasOwnProperty.call(
                form.inputConfigurations[name], 'target'
            )
        ) {
            if (
                typeof form.inputConfigurations[name].target ===
                    'string' &&
                (form.inputConfigurations[name].target).length
            )
                result[form.inputConfigurations[name].target] =
                    value
        } else
            result[name] = value

    return result
}
/**
 * Check the validation state of all content-projected inputs, represents
 * overall validation state, and sends data to the configured target.
 * @param form - Form instance to submit.
 * @param event - Triggered event object.
 * @returns A promise resolving when submission has finished.
 */
export const doSubmit = async (
    form: SubmitForm,
    event: KeyboardEvent | MouseEvent
): Promise<void> => {
    try {
        event.preventDefault()
        event.stopPropagation()

        if (form.submitted || form.pending)
            return

        form.invalid = true
        form.invalidConstraint = null
        form.valid = !form.invalid

        const target: EventTarget | null = form.submitButtons.length ?
            form.submitButtons[0] :
            event.target
        const newWindow: boolean = target ?
            (target as HTMLElement).getAttribute('target') === '_blank' :
            false

        form.setAttribute('submitted', '')
        if (form.reCaptchaFallbackRendered)
            form.setAttribute('re-captcha-fallback-rendered', '')

        form.runEvaluations()

        await form.resetAllHiddenNonPersistentInputs()

        const {data, invalidInputNames} = form.getData()

        if (invalidInputNames.length) {
            // Trigger input components to present their validation state.
            for (const {domNodes} of Object.values(
                form.inputConfigurations
            ))
                for (const domNode of domNodes)
                    domNode.showInitialValidationState = true
            form.handleInvalidSubmittedInput(data, invalidInputNames)
        } else if (
            form.reCaptchaFallbackRendered &&
            form.reCaptchaFallbackInput?.hasAttribute('invalid')
        ) {
            form.updateMessageBox('Please do the re-captcha challenge.')

            void form.scrollAndFocus(form.reCaptchaFallbackInput)
        } else {
            form.resolvedConfiguration.reCaptcha.token =
                (await form.reCaptchaPromise) || ''

            form.onceSubmitted = form.submitted = true

            form.invalid = false
            form.valid = !form.invalid

            const fieldValues: Array<InputConfiguration> =
                form.inputNames.map((name: string): InputConfiguration =>
                    form.inputConfigurations[name]
                )
            const values: Array<unknown> = [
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

                ...fieldValues
            ]
            const scope: Mapping<unknown> = form.self.baseScopeNames
                .concat(form.inputNames)
                .reduce(
                    (
                        scope: Mapping<unknown>,
                        name: string,
                        index: number
                    ): Mapping<unknown> => {
                        scope[name] = values[index]
                        return scope
                    },
                    {}
                )

            for (
                const constraint of form.resolvedConfiguration.constraints
            ) {
                const evaluatedConstraint: EvaluationResult =
                    evaluate(constraint.evaluation, {scope})
                if (evaluatedConstraint.error)
                    throw new Error(evaluatedConstraint.error)
                if (!evaluatedConstraint.result) {
                    form.updateMessageBox(constraint.description)

                    form.invalid = true
                    form.invalidConstraint = constraint
                    form.valid = !form.invalid

                    break
                }
            }

            if (form.valid) {
                form.updateMessageBox(null)

                await form.handleValidSubmittedInput(
                    event, data, newWindow
                )
            } else
                form.triggerEvent(
                    'invalidSubmit', {reference: {data, invalidInputNames}}
                )

            form.submitted = false
        }
    } catch (error) {
        void log.warn(`Submitting failed: ${represent(error)}`)

        // NOTE: Allow to submit again after a failed submission.
        form.submitted = false
        if (form.pending)
            await form.stopBackgroundProcess(event)
    }
}

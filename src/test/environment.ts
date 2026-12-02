// #!/usr/bin/env babel-node
// -*- coding: utf-8 -*-
'use strict'
/* !
    region header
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

import type {AnnotatedInputDomNode, InputConfiguration} from '../type'

import {globalContext} from 'clientnode'
import nodeFetch, {Headers as NodeFetchHeaders} from 'node-fetch'
import TextInput from 'web-input-material/components/TextInput'

import {afterEach, beforeEach, jest} from '@jest/globals'
import '@webcomponents/webcomponentsjs/custom-elements-es5-adapter'

import AgileForm, {api, log} from '../index'
// endregion
/*
    NOTE: We have to preload this module to avoid introducing an additional
    asynchronous chunk.
*/
// eslint-disable-next-line @typescript-eslint/no-require-imports
require('node-fetch/src/utils/multipart-parser')
globalContext.fetch = nodeFetch as unknown as typeof fetch
if (!(globalContext.Headers as unknown))
    globalContext.Headers = NodeFetchHeaders as unknown as typeof Headers

// Registers "text-input" tag.
TextInput.register()

export const name = 'test-form'
api.register(name)
/**
 * Creates a not yet connected instance of the registered form component.
 * @returns Created form instance.
 */
export const createFormElement = (): AgileForm => {
    const form = document.createElement(name)

    if (!(form instanceof AgileForm))
        throw new Error(`"${name}" is not registered as "AgileForm".`)

    return form as AgileForm
}
// region helper
export const originalFetch = globalContext.fetch

/**
 * Creates a not yet connected form instance with disabled animations.
 * @returns Created form instance.
 */
export const createForm = (): AgileForm => {
    const form = createFormElement()
    form.resolvedConfiguration.animation = false

    return form
}
/**
 * Creates a minimal input configuration.
 * @param inputName - Name of the input.
 * @param configuration - Additional configurations to merge.
 * @returns Created input configuration.
 */
export const createInputConfiguration = (
    inputName: string, configuration: Partial<InputConfiguration> = {}
): InputConfiguration => ({
    domNodes: [], name: inputName, properties: {}, ...configuration
})
/**
 * Creates a dom node to be used as input.
 * @param tagName - Tag name of the node to create.
 * @returns Created dom node.
 */
export const createDomNode = (tagName = 'div'): AnnotatedInputDomNode =>
    document.createElement(tagName) as unknown as AnnotatedInputDomNode
/**
 * Records all given events triggered on the given form.
 * @param form - Form to listen on.
 * @param names - Event names to record.
 * @returns List of recorded event name and detail tuples.
 */
export const recordEvents = (
    form: AgileForm, names: Array<string>
): Array<[string, Mapping<unknown>]> => {
    const events: Array<[string, Mapping<unknown>]> = []
    for (const eventName of names)
        form.addEventListener(eventName, (event: Event) => {
            events.push(
                [eventName, (event as CustomEvent<Mapping<unknown>>).detail]
            )
        })

    return events
}
/**
 * Creates a fetch response like object.
 * @param body - Response text.
 * @param status - Http status code.
 * @param ok - Indicates a successful response.
 * @returns Created response.
 */
export const createResponse = (
    body: string, status = 200, ok = status >= 200 && status < 300
): Response => ({
    ok,
    status,
    text: () => Promise.resolve(body)
}) as unknown as Response
/**
 * Replaces global fetch implementation with a mock.
 * @param implementation - Mocked fetch implementation.
 * @returns Created mock.
 */
export const mockFetch = (
    implementation: () => Promise<Response>
): jest.Mock<() => Promise<Response>> => {
    const mock = jest.fn(implementation)
    globalContext.fetch = mock

    return mock
}
/**
 * Retrieves the current location hash.
 * @returns Current location hash.
 */
export const getHash = (): string => location.hash

export let logDebug: jest.SpiedFunction<typeof log.debug>
export let logError: jest.SpiedFunction<typeof log.error>
export let logWarn: jest.SpiedFunction<typeof log.warn>
export let scrollTo: jest.SpiedFunction<typeof window.scrollTo>

beforeEach(() => {
    logDebug = jest.spyOn(log, 'debug')
        .mockImplementation(() => Promise.resolve())
    logError = jest.spyOn(log, 'error')
        .mockImplementation(() => Promise.resolve())
    jest.spyOn(log, 'info').mockImplementation(() => Promise.resolve())
    logWarn = jest.spyOn(log, 'warn')
        .mockImplementation(() => Promise.resolve())

    scrollTo = jest.spyOn(window, 'scrollTo').mockImplementation(() => {
        // Not supported by jsdom.
    })
})
afterEach(() => {
    jest.restoreAllMocks()

    globalContext.fetch = originalFetch
    history.replaceState(null, '', '/')
})

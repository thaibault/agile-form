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

import type {TargetConfiguration} from '../type'

import {describe, expect, jest, test} from '@jest/globals'

import {
    createDomNode,
    createForm,
    createInputConfiguration,
    createResponse,
    getHash,
    logWarn,
    mockFetch,
    recordEvents
} from './environment'
// endregion
describe('AgileForm network', (): void => {
    test('doRequest succeeds', async (): Promise<void> => {
        const form = createForm()
        const fetch = mockFetch(() => Promise.resolve(createResponse(
            `)]}',{"data": {"a": 1}}`
        )))

        const target: TargetConfiguration = {
            options: {
                body: {b: 2} as unknown as string,
                headers: {
                    Boolean: true as unknown as string,
                    Empty: ' ',
                    Number: 2 as unknown as string,
                    Object: {} as unknown as string,
                    String: 'value'
                },
                method: 'PUT'
            },
            url: 'http://localhost/api'
        }

        const response = await form.doRequest(target)

        expect(response).toHaveProperty('data', {a: 1})
        expect(fetch).toHaveBeenCalledTimes(1)
        expect(target.options?.body).toStrictEqual('{"b":2}')

        const headers = target.options?.headers as Headers
        expect(headers.get('boolean')).toStrictEqual('true')
        expect(headers.get('number')).toStrictEqual('2')
        expect(headers.get('string')).toStrictEqual('value')
        expect(headers.has('empty')).toStrictEqual(false)
        expect(headers.has('object')).toStrictEqual(false)

        // Without options.
        expect(await form.doRequest({url: 'http://localhost/api'}))
            .toHaveProperty('data', {a: 1})
    })
    test('doRequest authentication response', async (): Promise<void> => {
        const form = createForm()
        const events = recordEvents(form, ['serverAuthenticationInvalid'])
        mockFetch(() =>
            Promise.resolve(createResponse('{"result": true}', 401, true))
        )

        expect(await form.doRequest({url: 'http://localhost/api'}, {a: 1}))
            .toHaveProperty('data', {result: true})
        expect(events).toHaveLength(1)
        expect(events[0][1]).toHaveProperty('reference.request', {a: 1})
    })
    test('doRequest fails', async (): Promise<void> => {
        const form = createForm()
        const events = recordEvents(
            form, ['serverEMailAddressInvalid', 'serverUnexpected']
        )

        mockFetch(() => Promise.reject(new Error('offline')))
        expect(await form.doRequest({url: 'http://localhost/api'}))
            .toBeNull()

        mockFetch(() => Promise.resolve(createResponse('no json')))
        expect(await form.doRequest({url: 'http://localhost/api'}))
            .toBeNull()

        mockFetch(() => Promise.resolve(createResponse('{}', 406)))
        expect(await form.doRequest({url: 'http://localhost/api'}))
            .toBeNull()

        expect(events.map(([eventName]) => eventName)).toStrictEqual(
            [
                'serverUnexpected',
                'serverUnexpected',
                'serverEMailAddressInvalid'
            ]
        )
        expect(logWarn).toHaveBeenCalled()
    })
    test('handleValidSubmittedInput without target', async (): Promise<
        void
    > => {
        const form = createForm()
        form.resolvedConfiguration.debug = true
        const events = recordEvents(form, ['validSubmit'])
        const fetch = mockFetch(() => Promise.resolve(createResponse('{}')))

        await form.handleValidSubmittedInput(new Event('submit'), {a: 1})

        expect(events).toHaveLength(1)
        expect(fetch).not.toHaveBeenCalled()
        expect(form.determinedTargetURL).toBeNull()
        expect(form.pending).toStrictEqual(false)
        expect(form.resolvedConfiguration.data).toStrictEqual({a: 1})
    })
    test('handleValidSubmittedInput with target', async (): Promise<
        void
    > => {
        const form = createForm()
        form.inputConfigurations = {
            a: createInputConfiguration('a', {target: 'A'})
        }
        form.createDependencyMapping()
        const url = 'http://localhost/api'
        ;(form.resolvedConfiguration.target as TargetConfiguration).url = url
        const fetch = mockFetch(() => Promise.resolve(createResponse(
            '{"data": {"b": 2}}'
        )))

        await form.handleValidSubmittedInput(new Event('submit'), {a: 1})

        expect(fetch).toHaveBeenCalledTimes(1)
        const [requestedURL, options] =
            fetch.mock.calls[0] as unknown as [string, RequestInit]
        expect(requestedURL).toStrictEqual(url)
        expect(options.body).toStrictEqual('{"A":1}')
        expect(options.method).toStrictEqual('PUT')
        expect(form.determinedTargetURL).toStrictEqual(url)
        expect(form.response).toHaveProperty('data', {b: 2})
        expect(form.latestResponse).toBe(form.response)
        expect(form.pending).toStrictEqual(false)

        // Redirect after successful submit.
        form.resolvedConfiguration.targetActions = {done: {
            code: '', indicator: () => true, name: 'done', target: '#done'
        }}
        await form.handleValidSubmittedInput(new Event('submit'), {a: 1})
        expect(getHash()).toStrictEqual('#done')
        expect(form.pending).toStrictEqual(true)
    })
    test('doSubmit', async (): Promise<void> => {
        const form = createForm()
        const events = recordEvents(form, ['invalidSubmit'])
        const handleValidSubmittedInput =
            jest.spyOn(form, 'handleValidSubmittedInput')
                .mockImplementation(() => Promise.resolve())
        void form.updateReCaptchaToken()

        const event = new MouseEvent('click', {cancelable: true})

        // Pending forms can not be submitted.
        await form.doSubmit(event)
        expect(event.defaultPrevented).toStrictEqual(true)
        expect(form.hasAttribute('submitted')).toStrictEqual(false)

        form.pending = false

        // Invalid inputs.
        const domNode = createDomNode('input')
        domNode.setAttribute('name', 'a')
        domNode.invalid = true
        form.appendChild(domNode)
        form.inputConfigurations = {a: createInputConfiguration('a', {
            domNode, domNodes: [domNode], shown: true, value: 'x'
        })}
        form.inputNames = ['a']

        await form.doSubmit(event)
        expect(form.hasAttribute('submitted')).toStrictEqual(true)
        expect(form.message)
            .toStrictEqual('The following inputs are invalid "a".')
        expect(domNode.showInitialValidationState).toStrictEqual(true)
        expect(form.invalid).toStrictEqual(true)

        // Missing re-captcha challenge.
        domNode.invalid = false
        const reCaptchaFallbackInput = createDomNode()
        reCaptchaFallbackInput.setAttribute('invalid', '')
        form.reCaptchaFallbackInput = reCaptchaFallbackInput
        form.reCaptchaFallbackRendered = true

        await form.doSubmit(event)
        expect(form.hasAttribute('re-captcha-fallback-rendered'))
            .toStrictEqual(true)
        expect(form.message)
            .toStrictEqual('Please do the re-captcha challenge.')

        form.reCaptchaFallbackRendered = false

        // Unsatisfied constraint.
        const constraint = {
            description: 'Need y.', evaluation: 'a.value === "y"'
        }
        form.resolvedConfiguration.constraints = [constraint]

        await form.doSubmit(event)
        expect(form.message).toStrictEqual('Need y.')
        expect(form.invalidConstraint).toStrictEqual(constraint)
        expect(form.submitted).toStrictEqual(false)
        expect(events).toHaveLength(1)
        expect(handleValidSubmittedInput).not.toHaveBeenCalled()

        // Broken constraint.
        form.resolvedConfiguration.constraints =
            [{description: '', evaluation: '('}]
        await form.doSubmit(event)
        expect(logWarn).toHaveBeenCalled()
        // A failed submission can be retried.
        expect(form.submitted).toStrictEqual(false)
        expect(form.pending).toStrictEqual(false)

        // Valid submit into new window.
        form.resolvedConfiguration.constraints = []
        const submitButton = createDomNode('button')
        submitButton.setAttribute('target', '_blank')
        form.submitButtons = [submitButton]

        await form.doSubmit(event)
        expect(form.valid).toStrictEqual(true)
        expect(form.onceSubmitted).toStrictEqual(true)
        expect(form.message).toStrictEqual('')
        expect(handleValidSubmittedInput)
            .toHaveBeenCalledWith(event, {a: 'x'}, true)
    })
    test('initialize', async (): Promise<void> => {
        const form = createForm()
        const events = recordEvents(form, ['initialize', 'initialized'])
        const fetch = mockFetch(() => Promise.resolve(createResponse(
            '{"data": {"a": 1}}'
        )))

        // Nothing to request.
        await form.initialize()
        expect(events.map(([eventName]) => eventName))
            .toStrictEqual(['initialize'])
        expect(fetch).not.toHaveBeenCalled()

        // Successful request.
        const url = 'http://localhost/initialize'
        form.resolvedConfiguration.initializeTarget.url = url

        events.length = 0
        await form.initialize()
        expect(events.map(([eventName]) => eventName))
            .toStrictEqual(['initialize', 'initialized'])
        expect(events[1][1]).toHaveProperty('target.url', url)
        expect(form.initialResponse).toHaveProperty('data', {a: 1})
        expect(form.latestResponse).toBe(form.initialResponse)
        expect(form.pending).toStrictEqual(false)

        // Redirect depending on initial response.
        form.resolvedConfiguration.targetActions = {initialize: {
            code: '',
            indicator: () => true,
            name: 'initialize',
            target: '#initialized'
        }}
        await form.initialize()
        expect(getHash()).toStrictEqual('#initialized')

        // Unsuccessful request.
        mockFetch(() => Promise.resolve(createResponse('{}', 500)))
        events.length = 0
        await form.initialize()
        expect(form.initialResponse).toBeNull()
        expect(events.map(([eventName]) => eventName))
            .toStrictEqual(['initialize'])
        expect(form.pending).toStrictEqual(false)
    })
})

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

import type {FormResponse, TargetAction} from '../type'

import {timeout} from 'clientnode'

import {describe, expect, jest, test} from '@jest/globals'

import AgileForm from '../index'

import {
    createDomNode,
    createForm,
    createInputConfiguration,
    getHash,
    recordEvents,
    scrollTo
} from './environment'
// endregion
describe('AgileForm helper', (): void => {
    test('resolveTargetAction', (): void => {
        const form = createForm()

        /**
         * Creates a target action for given target and optional indicator
         * result.
         * @param target - Target to use.
         * @param result - Value the indicator should return. No indicator will
         * be created if omitted.
         * @returns Created target action.
         */
        const action = (
            target: unknown, result?: unknown
        ): TargetAction => ({
            code: '',
            indicator: result === undefined ? undefined : () => result,
            name: 'test',
            target: target as string
        })

        expect(form.resolveTargetAction(action('/a'), 'test')).toBeNull()
        expect(form.resolveTargetAction(action('/a', false), 'test'))
            .toBeNull()
        expect(form.resolveTargetAction(action(' /a ', true), 'test'))
            .toStrictEqual('/a')
        expect(form.resolveTargetAction(action(undefined, true), 'test'))
            .toStrictEqual('')
        expect(form.resolveTargetAction(
            action('/a', 'https://example.com/b'), 'test'
        )).toStrictEqual('https://example.com/b')
        expect(form.resolveTargetAction(action('/a', '//host/b'), 'test'))
            .toStrictEqual('//host/b')
        expect(form.resolveTargetAction(action('', 'b=2'), 'test'))
            .toStrictEqual('b=2')
        expect(form.resolveTargetAction(action('/a?', 'b=2'), 'test'))
            .toStrictEqual('/a?b=2')
        expect(form.resolveTargetAction(action('/a?c=1&', 'b=2'), 'test'))
            .toStrictEqual('/a?c=1&b=2')
        expect(form.resolveTargetAction(action('/a', 'b=2'), 'test'))
            .toStrictEqual('/a?b=2')
        expect(form.resolveTargetAction(action('/a?c=1', 'b=2'), 'test'))
            .toStrictEqual('/a?c=1&b=2')
    })
    test('determineEventName', (): void => {
        const form = createForm()

        /**
         * Creates an "original" named custom event with given detail.
         * @param detail - Event detail.
         * @returns Created event.
         */
        const event = (detail?: unknown): Event =>
            new CustomEvent('original', {detail})

        expect(form.determineEventName(new Event('click')))
            .toStrictEqual('click')
        expect(form.determineEventName(event())).toStrictEqual('original')
        expect(form.determineEventName(event({type: 'detail'})))
            .toStrictEqual('detail')
        expect(form.determineEventName(event({parameter: []})))
            .toStrictEqual('original')
        expect(form.determineEventName(event({parameter: [{type: 'first'}]})))
            .toStrictEqual('first')
        expect(form.determineEventName(event({
            parameter: [{type: 'first'}, {type: 'second'}]
        }))).toStrictEqual('second')
        expect(form.determineEventName(event({
            parameter: [{type: 'first'}, {}]
        }))).toStrictEqual('first')
        expect(form.determineEventName(event({
            parameter: [{}, {}], type: 'detail'
        }))).toStrictEqual('detail')
        expect(form.determineEventName(
            {type: undefined} as unknown as Event
        )).toStrictEqual('unknown')
    })
    test('mapTargetNames', (): void => {
        const form = createForm()
        form.inputConfigurations = {
            a: createInputConfiguration('a'),
            b: createInputConfiguration('b', {target: 'B'}),
            c: createInputConfiguration('c', {target: ''})
        }

        expect(form.mapTargetNames({})).toStrictEqual({})
        expect(form.mapTargetNames({a: 1, b: 2, c: 3, d: 4}))
            .toStrictEqual({a: 1, B: 2, d: 4})
    })
    test('createDependencyMapping', (): void => {
        const form = createForm()
        form.inputConfigurations = {
            a: createInputConfiguration('a', {dependsOn: ['b', 'c']}),
            b: createInputConfiguration(
                'b', {dependsOn: 'c' as unknown as Array<string>}
            ),
            c: createInputConfiguration('c'),
            d: createInputConfiguration('d', {dependsOn: ['b', 'b']})
        }

        form.createDependencyMapping()

        expect(form.dependencyMapping).toStrictEqual({
            a: [], b: ['a', 'd'], c: ['a', 'b'], d: []
        })
    })
    test('handleUnsuccessfulSentRequest', (): void => {
        const form = createForm()
        const events = recordEvents(form, [
            'reCaptchaCheckFailed',
            'reCaptchaFallbackCheckFailed',
            'serverAuthenticationInvalid',
            'serverEMailAddressInvalid',
            'serverFormOutdated',
            'serverUnexpected'
        ])

        /**
         * Creates a form response mock with given status and data.
         * @param status - Http status code.
         * @param data - Response data.
         * @returns Created response.
         */
        const response = (status: number, data: unknown = {a: 1}) =>
            ({data, status}) as unknown as FormResponse

        form.handleUnsuccessfulSentRequest(response(406), {b: 2})
        form.handleUnsuccessfulSentRequest(response(401), null)
        form.handleUnsuccessfulSentRequest(response(403), null)
        form.handleUnsuccessfulSentRequest(response(420), null)
        form.reCaptchaFallbackRendered = true
        form.handleUnsuccessfulSentRequest(response(420), null)
        form.handleUnsuccessfulSentRequest(response(428), null)
        form.handleUnsuccessfulSentRequest(response(500, null), null)

        expect(events.map(([eventName]) => eventName)).toStrictEqual([
            'serverEMailAddressInvalid',
            'serverAuthenticationInvalid',
            'serverAuthenticationInvalid',
            'reCaptchaCheckFailed',
            'reCaptchaFallbackCheckFailed',
            'serverFormOutdated',
            'serverUnexpected'
        ])
        expect(events[0][1])
            .toStrictEqual({reference: {request: {b: 2}, response: {a: 1}}})
        expect(events[6][1])
            .toStrictEqual({reference: {request: null, response: null}})
    })
    test('handleValidSentData', (): void => {
        const form = createForm()
        const events = recordEvents(form, ['submitSuccessful'])
        const open = jest.spyOn(window, 'open')
            .mockImplementation(() => null)

        expect(form.handleValidSentData({a: 1})).toStrictEqual('')
        expect(events).toHaveLength(1)
        expect(events[0][1]).toHaveProperty('reference.request', {a: 1})

        let result: unknown = false
        form.resolvedConfiguration.targetActions = {
            initialize: {
                code: '', indicator: () => true, name: 'initialize', target: ''
            },
            fallback: {code: 'fallback', name: 'fallback', target: ' #b '},
            a: {
                code: '',
                indicator: () => result,
                name: 'a',
                target: '#a'
            }
        }

        expect(form.handleValidSentData({})).toStrictEqual('#b')
        expect(getHash()).toStrictEqual('#b')

        result = true
        expect(form.handleValidSentData({})).toStrictEqual('#a')
        expect(getHash()).toStrictEqual('#a')

        expect(form.handleValidSentData({}, true)).toStrictEqual('#a')
        expect(open).toHaveBeenCalledWith('#a')
    })
    test('handleInvalidSubmittedInput', async (): Promise<void> => {
        const form = createForm()
        const input = createDomNode('input')
        input.setAttribute('name', 'b')
        form.appendChild(input)
        const focus = jest.spyOn(input, 'focus')

        form.handleInvalidSubmittedInput({}, ['a'])
        expect(form.message)
            .toStrictEqual('The following inputs are invalid "a".')
        expect(focus).not.toHaveBeenCalled()

        form.handleInvalidSubmittedInput({}, ['a', 'b'])
        await timeout()
        expect(form.message)
            .toStrictEqual('The following inputs are invalid "a", "b".')
        expect(focus).toHaveBeenCalled()
    })
    test('runEvaluations', (): void => {
        const form = createForm()

        form.runEvaluations()
        expect(form._evaluationResults).toStrictEqual([])

        form.evaluations = [['a', () => 2], ['b', 3]]
        form.runEvaluations()
        expect(form._evaluationResults).toStrictEqual([2, 3])
    })
    test('updateMessageBox', (): void => {
        const form = createForm()
        const box = createDomNode()
        form.statusMessageBoxes = [box]

        form.updateMessageBox()
        expect(box.style.display).toStrictEqual('none')

        form.updateMessageBox('message')
        expect(form.message).toStrictEqual('message')
        expect(box.style.display).toStrictEqual('block')
        expect(box.textContent).toStrictEqual('message')

        form.updateMessageBox()
        expect(form.message).toStrictEqual('message')

        form.updateMessageBox(null)
        expect(form.message).toStrictEqual('')
        expect(box.style.display).toStrictEqual('none')
    })
    test('triggerEvent', (): void => {
        const form = createForm()
        const events = recordEvents(form, ['test'])

        const reference = {a: {b: 1}}
        expect(form.triggerEvent('test', {reference})).toStrictEqual(true)
        expect(form.triggerEvent('test', {plain: 2})).toStrictEqual(true)

        expect(events[0][1].reference).toStrictEqual(reference)
        expect(events[0][1].reference).not.toBe(reference)
        expect(events[1][1]).toStrictEqual({plain: 2})
    })
    test('getOffset', (): void => {
        const form = createForm()
        const domNode = createDomNode()

        expect(form.getOffset(domNode)).toStrictEqual({left: 0, top: 0})

        jest.spyOn(domNode, 'getBoundingClientRect').mockReturnValue(
            {left: 10, top: 20} as DOMRect
        )
        expect(form.getOffset(domNode)).toStrictEqual({left: 10, top: 20})
    })
    describe('scrollAndFocus', (): void => {
        /**
         * Overwrites a window or document property for the current test.
         * @param target - Object to overwrite on.
         * @param key - Property name to overwrite.
         * @param value - Value to provide.
         * @returns Function to restore the original property.
         */
        const overwrite = (
            target: object, key: string, value: number
        ): () => void => {
            const descriptor =
                Object.getOwnPropertyDescriptor(target, key)
            Object.defineProperty(target, key, {configurable: true, value})

            return () => {
                if (descriptor)
                    Object.defineProperty(target, key, descriptor)
                else
                    delete (target as Mapping<unknown>)[key]
            }
        }
        /**
         * Places given dom node at given document position on a document
         * with given height and a viewport of 768 pixels.
         * @param domNode - Node to position.
         * @param top - Document offset of the node.
         * @param documentHeight - Total scrollable document height.
         * @returns Function to restore all overwritten properties.
         */
        const setUpLayout = (
            domNode: HTMLElement, top: number, documentHeight: number
        ): () => void => {
            jest.spyOn(domNode, 'getBoundingClientRect')
                .mockReturnValue({left: 0, top} as DOMRect)

            const restorer = [
                overwrite(window, 'innerHeight', 768),
                overwrite(window, 'scrollY', 0),
                overwrite(
                    document.documentElement, 'scrollHeight', documentHeight
                )
            ]

            return () => {
                for (const restore of restorer)
                    restore()
            }
        }

        test('target position already reached', async (): Promise<
            void
        > => {
            const form = createForm()
            const domNode = createDomNode('input')
            const focus = jest.spyOn(domNode, 'focus')

            await form.scrollAndFocus(domNode)
            expect(focus).toHaveBeenCalledTimes(1)
            expect(scrollTo).not.toHaveBeenCalled()

            await form.scrollAndFocus(domNode, false)
            expect(focus).toHaveBeenCalledTimes(2)
        })
        test('instant scrolling', async (): Promise<void> => {
            const form = createForm()
            const domNode = createDomNode('input')
            const focus = jest.spyOn(domNode, 'focus')
            const restore = setUpLayout(domNode, 500, 2000)

            try {
                await form.scrollAndFocus(domNode, false)
            } finally {
                restore()
            }

            expect(scrollTo).toHaveBeenCalledWith(0, 415)
            expect(focus).toHaveBeenCalledTimes(1)
        })
        test('smooth scrolling to clamped target', async (): Promise<
            void
        > => {
            const form = createForm()
            const domNode = createDomNode('input')
            const focus = jest.spyOn(domNode, 'focus')
            // The document can be scrolled by at most 1000 - 768 = 232.
            const restore = setUpLayout(domNode, 5000, 1000)
            scrollTo.mockImplementation(() => {
                // Simulate an intermediate and the final scroll position.
                for (const position of [100, 232]) {
                    Object.defineProperty(
                        window, 'scrollY', {configurable: true, value: position}
                    )
                    window.dispatchEvent(new Event('scroll'))
                }
            })

            try {
                await form.scrollAndFocus(domNode)
            } finally {
                restore()
            }

            expect(scrollTo.mock.calls)
                .toStrictEqual([[{behavior: 'smooth', top: 232}]])
            expect(focus).toHaveBeenCalledTimes(1)
        })
        test('interrupted smooth scrolling', async (): Promise<void> => {
            const form = createForm()
            const domNode = createDomNode('input')
            const focus = jest.spyOn(domNode, 'focus')
            const restore = setUpLayout(domNode, 500, 2000)
            // Scrolling stops before reaching its target.
            scrollTo.mockImplementation(() => {
                window.dispatchEvent(new Event('scrollend'))
            })

            try {
                await form.scrollAndFocus(domNode)
            } finally {
                restore()
            }

            expect(focus).toHaveBeenCalledTimes(1)

            // Late scroll events do not focus again.
            window.dispatchEvent(new Event('scroll'))
            window.dispatchEvent(new Event('scrollend'))
            expect(focus).toHaveBeenCalledTimes(1)
        })
        test('smooth scrolling timeout', async (): Promise<void> => {
            const form = createForm()
            const domNode = createDomNode('input')
            const focus = jest.spyOn(domNode, 'focus')
            const restore = setUpLayout(domNode, 500, 2000)
            const timeoutInMilliseconds =
                AgileForm.scrollAndFocusTimeoutInMilliseconds
            AgileForm.scrollAndFocusTimeoutInMilliseconds = 10

            try {
                // No scroll related event will ever be triggered.
                await form.scrollAndFocus(domNode)
            } finally {
                AgileForm.scrollAndFocusTimeoutInMilliseconds =
                    timeoutInMilliseconds
                restore()
            }

            expect(focus).toHaveBeenCalledTimes(1)
        })
    })
    test('determineTemplateEvaluationScope', (): void => {
        const form = createForm()
        form.inputConfigurations = {a: createInputConfiguration('a')}
        form.inputNames = ['a']
        form.evaluations = [['b', () => 2]]
        form.runEvaluations()

        const scope = form.determineTemplateEvaluationScope()

        expect(scope).toHaveProperty('a', form.inputConfigurations.a)
        expect(scope).toHaveProperty('b', 2)
        expect(scope).toHaveProperty('pending', true)
        expect(scope).toHaveProperty('getData', form.getData)
    })
    test('determineConfigurationEvaluationScope', (): void => {
        const form = createForm()
        form.inputConfigurations = {a: createInputConfiguration('a')}
        form.inputNames = ['a']
        form.evaluations = [['b', 3]]
        form.runEvaluations()

        const scope = form.determineConfigurationEvaluationScope()

        expect(scope).toHaveProperty('a', form.inputConfigurations.a)
        expect(scope).toHaveProperty('b', 3)
        expect(scope).toHaveProperty('name', 'aForm')
        expect(scope).toHaveProperty('queryParameters', form.queryParameters)
    })
})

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

import type {AnnotatedInputDomNode, GroupSpecification} from '../type'

import {timeout} from 'clientnode'

import {describe, expect, jest, test} from '@jest/globals'

import {
    createDomNode, createForm, createInputConfiguration, logDebug, logWarn
} from './environment'
// endregion
describe('AgileForm visibility and reset', (): void => {
    test('fadeIn and fadeOut without animation', async (): Promise<void> => {
        const form = createForm()
        const domNode = createDomNode()

        await form.fadeOut(domNode)
        expect(domNode.style.display).toStrictEqual('none')
        expect(domNode.oldDisplay).toStrictEqual('initial')

        await form.fadeOut(domNode)
        expect(domNode.oldDisplay).toBeUndefined()

        await form.fadeIn(domNode)
        expect(domNode.style.display).toStrictEqual('block')
        expect(domNode.style.opacity).toStrictEqual('1')

        domNode.oldDisplay = 'flex'
        await form.fadeIn(domNode)
        expect(domNode.style.display).toStrictEqual('flex')
    })
    test('show and hide', async (): Promise<void> => {
        const form = createForm()
        const domNode = createDomNode()

        await form.hide(domNode)
        expect(domNode.getAttribute('aria-hidden')).toStrictEqual('true')

        await form.show(domNode)
        expect(domNode.hasAttribute('aria-hidden')).toStrictEqual(false)
    })
    test('showSpinner and hideSpinner', async (): Promise<void> => {
        const form = createForm()

        form.showSpinner()
        form.hideSpinner()

        const spinner = createDomNode()
        const focus = jest.spyOn(spinner, 'focus')
        form.spinner = [spinner]

        form.showSpinner()
        await timeout()
        expect(spinner.style.display).toStrictEqual('block')
        expect(focus).toHaveBeenCalled()

        form.hideSpinner()
        await timeout()
        expect(spinner.style.display).toStrictEqual('none')
        expect(spinner.getAttribute('aria-hidden')).toStrictEqual('true')
    })
    test('updateInputVisibility', async (): Promise<void> => {
        const form = createForm()
        form.resolvedConfiguration.debug = true
        const domNode = createDomNode()
        let shown = false
        form.inputConfigurations = {a: createInputConfiguration('a', {
            domNodes: [domNode], showIf: () => shown
        })}

        expect(await form.updateInputVisibility('a')).toStrictEqual(true)
        await timeout()
        expect(form.inputConfigurations.a.shown).toStrictEqual(false)
        expect(domNode.shown).toStrictEqual(false)
        expect(domNode.style.display).toStrictEqual('none')

        expect(await form.updateInputVisibility('a')).toStrictEqual(false)

        shown = true
        expect(await form.updateInputVisibility('a')).toStrictEqual(true)
        await timeout()
        expect(domNode.style.display).toStrictEqual('initial')
        expect(logDebug).toHaveBeenCalled()

        // Hidden inputs will be shown when everything should be shown.
        form.resolvedConfiguration.showAll = true
        shown = false
        expect(await form.updateInputVisibility('a')).toStrictEqual(true)
        await timeout()
        expect(domNode.shown).toStrictEqual(false)
        expect(domNode.hasAttribute('aria-hidden')).toStrictEqual(false)

        // Inputs without indicator are always shown.
        form.inputConfigurations.b = createInputConfiguration('b')
        expect(await form.updateInputVisibility('b')).toStrictEqual(true)
        expect(form.inputConfigurations.b.shown).toStrictEqual(true)
    })
    test('updateInputVisibility resets on hide', async (): Promise<void> => {
        const form = createForm()
        const domNode = createDomNode()
        domNode.value = 'changed'
        form.initialData = {a: 'initial'}
        form.inputConfigurations = {a: createInputConfiguration('a', {
            domNodes: [domNode],
            showIf: () => false,
            valuePersistence: 'resetOnHide'
        })}

        await form.updateInputVisibility('a')

        expect(domNode.value).toStrictEqual('initial')
    })
    test('updateAllGroups', async (): Promise<void> => {
        const form = createForm()
        form.resolvedConfiguration.debug = true

        const group = createDomNode()
        group.setAttribute('name', 'group')
        const firstChild = createDomNode()
        const secondChild = createDomNode()
        group.appendChild(firstChild)
        group.appendChild(secondChild)

        const specification: GroupSpecification =
            {children: [firstChild, secondChild], showReason: null}
        form.groups = [[group, specification]]

        firstChild.shown = true
        secondChild.shown = false
        form.updateAllGroups()
        await timeout()
        expect(group.shown).toStrictEqual(true)
        expect(specification.showReason).toStrictEqual([firstChild])
        expect(group.style.display).toStrictEqual('block')

        // Nothing changed.
        form.updateAllGroups()
        expect(group.shown).toStrictEqual(true)

        firstChild.shown = false
        form.updateAllGroups()
        await timeout()
        expect(group.shown).toStrictEqual(false)
        expect(specification.showReason).toBeNull()
        expect(group.style.display).toStrictEqual('none')

        // Show if indicator overwrites children state.
        specification.showIf = () => true
        specification.showIfExpression = 'true'
        form.updateAllGroups()
        expect(group.shown).toStrictEqual(true)
        expect(specification.showReason).toStrictEqual('true')

        // Empty groups are shown.
        const emptyGroup = createDomNode()
        emptyGroup.setAttribute('data-name', 'empty')
        form.groups = [[emptyGroup, {children: [], showReason: null}]]
        form.updateAllGroups()
        expect(emptyGroup.shown).toStrictEqual(true)
        expect(logDebug).toHaveBeenCalled()
    })
    test('updateGroupContent', (): void => {
        const form = createForm()
        form.inputConfigurations = {a: createInputConfiguration('a', {
            value: 'value'
        })}
        form.inputNames = ['a']

        const group = createDomNode()
        group.innerHTML = '<span>${a.value}</span>'

        form.updateGroupContent(group)

        expect(group.textContent).toStrictEqual('value')
    })
    test('resetInput', async (): Promise<void> => {
        const form = createForm()
        const domNode = createDomNode()
        form.initialData = {a: 'initial'}
        form.inputConfigurations = {
            a: createInputConfiguration('a', {
                domNodes: [domNode], properties: {default: 'default'}
            }),
            b: createInputConfiguration('b', {domNodes: [createDomNode()]})
        }

        expect(await form.resetInput('unknown')).toStrictEqual(false)

        expect(await form.resetInput('a')).toStrictEqual(true)
        expect(domNode.value).toStrictEqual('initial')

        expect(await form.resetInput('a', true)).toStrictEqual(true)
        expect(domNode.value).toStrictEqual('default')

        expect(await form.resetInput('a', null)).toStrictEqual(true)
        expect(domNode.value).toBeNull()

        form.inputConfigurations.b.domNodes[0].value = 'changed'
        expect(await form.resetInput('b', true)).toStrictEqual(true)
        expect(form.inputConfigurations.b.domNodes[0].value).toBeNull()
    })
    test('doReset and reset button handler', async (): Promise<void> => {
        const form = createForm()
        form.inputConfigurations = {
            a: createInputConfiguration('a'), b: createInputConfiguration('b')
        }
        const resetInput = jest.spyOn(form, 'resetInput')
            .mockImplementation((inputName: string) => {
                if (inputName === 'b')
                    return Promise.reject(new Error('failed'))

                return Promise.resolve(true)
            })

        const event = new MouseEvent('click', {cancelable: true})
        await form.doReset(event, true)
        expect(event.defaultPrevented).toStrictEqual(true)
        expect(resetInput).toHaveBeenCalledWith('a', true)
        expect(resetInput).toHaveBeenCalledWith('b', true)
        expect(logWarn).toHaveBeenCalled()

        const doReset = jest.fn(() => Promise.resolve())
        form.doReset = doReset

        form.onClear(event)
        form.onReset(event)
        form.onTruncate(event)
        expect(doReset.mock.calls).toStrictEqual(
            [[event, true], [event, false], [event]]
        )
    })
    test('resetAllHiddenNonPersistentInputs', async (): Promise<void> => {
        const form = createForm()
        form.inputConfigurations = {
            a: createInputConfiguration('a', {shown: false}),
            b: createInputConfiguration(
                'b', {shown: false, valuePersistence: 'persistent'}
            ),
            c: createInputConfiguration('c', {shown: true})
        }
        const resetInput = jest.spyOn(form, 'resetInput')
            .mockImplementation(() => Promise.resolve(true))

        await form.resetAllHiddenNonPersistentInputs()

        expect(resetInput.mock.calls).toStrictEqual([['a']])
    })
    test('onKeyDown', (): void => {
        const form = createForm()
        const doSubmit = jest.fn(() => Promise.resolve())
        form.doSubmit = doSubmit

        const input = createDomNode('input')
        form.appendChild(input)
        const outside = createDomNode('input')

        for (const domNode of [input, outside])
            domNode.addEventListener('keydown', form.onKeyDown)

        input.dispatchEvent(new KeyboardEvent('keydown', {code: 'KeyA'}))
        outside.dispatchEvent(new KeyboardEvent('keydown', {code: 'Enter'}))
        expect(doSubmit).not.toHaveBeenCalled()

        input.dispatchEvent(new KeyboardEvent('keydown', {code: 'Enter'}))
        expect(doSubmit).toHaveBeenCalledTimes(1)
    })
    test('getData', (): void => {
        const form = createForm()
        const invalidDomNode = createDomNode()
        invalidDomNode.invalid = true

        form.inputConfigurations = {
            a: createInputConfiguration('a', {
                domNode: invalidDomNode, shown: true, value: 'a'
            }),
            b: createInputConfiguration('b', {
                transformer: (value: unknown) => (value as number) * 2,
                value: 2
            }),
            c: createInputConfiguration('c', {value: null}),
            'd.e': createInputConfiguration('d.e', {value: 'computed'}),
            f: createInputConfiguration(
                'f', {value: [{value: 1}, {value: 2}]}
            ),
            g: createInputConfiguration('g', {value: [1, {value: 2}]}),
            h: createInputConfiguration(
                'h', {dataMapping: 'item.x + 1', value: {x: 1}}
            ),
            i: createInputConfiguration('i', {
                dataMapping: {i1: 'x', i2: 'name'}, value: {x: 5}
            }),
            j: createInputConfiguration('j', {
                domNode: invalidDomNode, shown: false, value: 'j'
            })
        }

        expect(form.getData()).toStrictEqual({
            data: {
                a: 'a', b: 4, f: [1, 2], g: [1, {value: 2}], h: 2,
                i1: 5, i2: 'i', j: 'j'
            },
            invalidInputNames: ['a']
        })

        form.inputConfigurations.k = createInputConfiguration(
            'k', {dataMapping: 'notDefined', value: {}}
        )
        expect(() => form.getData()).toThrow()

        form.inputConfigurations.k = createInputConfiguration(
            'k', {dataMapping: {k: 'notDefined'}, value: {}}
        )
        expect(() => form.getData()).toThrow()
    })
    test('isDeterminedStateValueNeeded', (): void => {
        const form = createForm()

        /**
         * Configures input "a" with given dom node and value and checks
         * whether a determined state value is needed for it.
         * @param domNode - Partial dom node to configure.
         * @param value - Value to configure.
         * @returns Indicator.
         */
        const check = (
            domNode: Partial<AnnotatedInputDomNode> | undefined,
            value: unknown
        ): boolean => {
            form.inputConfigurations = {a: createInputConfiguration('a', {
                domNode: domNode as AnnotatedInputDomNode, value
            })}

            return form.isDeterminedStateValueNeeded('a')
        }

        expect(check(undefined, 'a')).toStrictEqual(false)
        expect(check({initialValue: 'a'}, 'a')).toStrictEqual(false)
        expect(check({initialValue: 'a'}, 'b')).toStrictEqual(true)
        expect(check({default: 'a'}, 'a')).toStrictEqual(false)
        expect(check({default: 'a'}, 'b')).toStrictEqual(true)
        expect(check({default: null, type: 'boolean'}, undefined))
            .toStrictEqual(false)
        expect(check({default: null, type: 'string'}, undefined))
            .toStrictEqual(true)
        expect(check(
            {default: null, selection: [true, false], type: 'boolean'},
            undefined
        )).toStrictEqual(true)
        expect(check(
            {
                default: null,
                selection: {a: true, b: false} as unknown as Array<unknown>,
                type: 'boolean'
            },
            undefined
        )).toStrictEqual(true)
    })
    test('determineStateURL', (): void => {
        const form = createForm()
        const domNode = createDomNode()
        domNode.dirty = true
        form.inputConfigurations = {
            a: createInputConfiguration('a', {domNode, value: 'value'}),
            'b.c': createInputConfiguration('b.c', {domNode, value: 'value'}),
            d: createInputConfiguration('d', {value: 'no node'})
        }

        // Inputs are not part of the default url configuration mask.
        expect(form.determineStateURL()).toStrictEqual(
            {encoded: document.URL, plain: decodeURI(document.URL)}
        )

        form.resolvedConfiguration.urlConfigurationMask =
            {exclude: false, include: true}
        const serialized = '{"inputs":{"a":{"properties":{"value":"value"}}}}'
        expect(form.determineStateURL()).toStrictEqual({
            encoded:
                `${document.URL}?aForm=${encodeURIComponent(serialized)}`,
            plain: `${document.URL}?aForm=${serialized}`
        })

        // Existing state parameter will be replaced.
        history.replaceState(null, '', '/?aForm={}&b=1')
        expect(form.determineStateURL().plain).toStrictEqual(
            `http://localhost/?b=1&aForm=${serialized}`
        )
        history.replaceState(null, '', '/?b=1&')
        expect(form.determineStateURL().plain).toStrictEqual(
            `http://localhost/?b=1&aForm=${serialized}`
        )

        // Existing url configuration will be updated.
        form.urlConfiguration = {
            inputs: {a: {properties: {value: 'old'}}},
            tags: ['tag']
        }
        expect(form.determineStateURL().plain).toStrictEqual(
            'http://localhost/?b=1&aForm=' +
            '{"inputs":{"a":{"properties":{"value":"value"}}},' +
            '"tag":{"values":["tag"]}}'
        )

        // Too long values will be removed.
        form.resolvedConfiguration.urlConfigurationCharacterLimit = 1
        expect(form.determineStateURL().plain).toStrictEqual(
            'http://localhost/?b=1&aForm={"tag":{"values":["tag"]}}'
        )
    })
})

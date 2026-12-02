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

import type {AnnotatedDomNode} from '../type'

import {timeout} from 'clientnode'

import {describe, expect, jest, test} from '@jest/globals'

import AgileForm from '../index'

import {createForm, createFormElement, recordEvents} from './environment'
// endregion
describe('AgileForm rendering', (): void => {
    /**
     * Creates, configures and renders a form with given content.
     * @param content - Inner html of the form.
     * @param configuration - Form configuration.
     * @returns Rendered form.
     */
    const renderForm = async (
        content: string, configuration: Mapping<unknown> = {}
    ): Promise<AgileForm> => {
        const form = createFormElement()
        form.innerHTML = content
        form.setAttribute(
            'configuration',
            JSON.stringify({animation: false, ...configuration})
        )
        document.body.appendChild(form)

        /*
            NOTE: Connecting triggers rendering; an additional explicit
            render call would race with it.
        */
        await timeout()
        await form.renderState.promise

        return form
    }

    test('connects configured inputs, groups and actions', async (): Promise<
        void
    > => {
        const form = await renderForm(
            `
                <div class="agile-form__group" name="group"
                    show-if="a.value === 'show'"
                >
                    <input name="b">
                </div>
                <input name="a">
                <div class="agile-form__status-message"></div>
                <button action="double">double</button>
                <button clear>clear</button>
                <button reset>reset</button>
                <button truncate>truncate</button>
                <button submit>submit</button>
            `,
            {
                actions: {double: {code: 'ev * 2'}},
                evaluations: [['ev', '1 + 1']],
                inputs: {
                    a: {properties: {value: 'hide'}},
                    b: {
                        dependsOn: ['a'],
                        dynamicExtendExpressions: {placeholder: 'a.value'},
                        showIfExpression: 'a.value === "show"'
                    },
                    c: {}
                }
            }
        )

        const inputA = form.querySelector('[name="a"]') as HTMLInputElement
        const inputB = form.querySelector('[name="b"]') as HTMLInputElement
        const group = form.querySelector('[name="group"]') as AnnotatedDomNode
        const messageBox = form.querySelector(
            '.agile-form__status-message'
        ) as HTMLElement

        expect(form.inputConfigurations.a.domNode).toBe(inputA)
        expect(form.inputConfigurations.b.domNodes).toStrictEqual([inputB])
        expect(form.initialData).toHaveProperty('a', 'hide')
        expect(form.dependencyMapping.a).toStrictEqual(['b'])
        expect(form.groups).toHaveLength(1)
        expect(form.pending).toStrictEqual(false)

        // Missing configured input "c" is reported.
        expect(form.message).toStrictEqual(
            'Missing input for expected model name "c".'
        )
        expect(messageBox.textContent).toStrictEqual(form.message)

        // Dependent input state.
        expect(inputB.placeholder).toStrictEqual('hide')
        expect(form.inputConfigurations.b.shown).toStrictEqual(false)
        expect(group.shown).toStrictEqual(false)

        // Changing an input updates dependent inputs and groups.
        inputA.value = 'show'
        inputA.dispatchEvent(new Event('change'))
        await timeout(500)
        await timeout()
        expect(form.inputConfigurations.b.shown).toStrictEqual(true)
        expect(inputB.placeholder).toStrictEqual('show')
        expect(group.shown).toStrictEqual(true)

        // Actions.
        ;(form.querySelector('[action="double"]') as HTMLElement).click()
        await timeout()
        await timeout()
        expect(form.actionResults).toHaveProperty('double', 4)

        // Reset buttons.
        ;(form.querySelector('[clear]') as HTMLElement).click()
        await timeout()
        expect(inputA.value).toStrictEqual('')
        ;(form.querySelector('[reset]') as HTMLElement).click()
        await timeout()
        expect(inputA.value).toStrictEqual('hide')

        // Submit.
        const events = recordEvents(form, ['validSubmit'])
        ;(form.querySelector('[submit]') as HTMLElement).click()
        await timeout()
        await timeout()
        expect(events).toHaveLength(1)
        expect(events[0][1]).toHaveProperty('reference.a', 'hide')

        // Disconnecting removes all input bindings.
        expect(Object.keys(form.inputEventBindings))
            .toStrictEqual(['a', 'b', 'c'])
        form.remove()
        expect(form.inputEventBindings).toStrictEqual({})
    })
    test('prototyping mode', async (): Promise<void> => {
        const form = await renderForm(
            '<input name="x"><input name="y"><input>'
        )

        expect(Object.keys(form.inputConfigurations)).toStrictEqual(['x', 'y'])
        expect(form.inputConfigurations.x.dependsOn).toStrictEqual(['x', 'y'])
        expect(form.message)
            .toStrictEqual('Missing attribute "name" for 2. given input.')

        form.remove()
    })
    test('unknown input', async (): Promise<void> => {
        const form = await renderForm(
            '<input name="a"><input name="unknown">', {inputs: {a: {}}}
        )

        expect(Object.keys(form.inputConfigurations)).toStrictEqual(['a'])
        expect(form.message).toStrictEqual(
            'Given input "unknown" not found in current configuration. ' +
            'Expected names are: "a".'
        )

        form.remove()
    })
    test('overlapping render calls', async (): Promise<void> => {
        const form = createFormElement()
        form.innerHTML = '<input name="x"><input name="y">'
        form.setAttribute('configuration', '{animation: false}')

        let running = 0
        let maximumRunning = 0
        const processRendering = form.processRendering.bind(form)
        const processRenderingSpy = jest.spyOn(form, 'processRendering')
            .mockImplementation(async (
                reason: string, resolveRendering: boolean
            ) => {
                running += 1
                maximumRunning = Math.max(maximumRunning, running)

                try {
                    await processRendering(reason, resolveRendering)
                } finally {
                    running -= 1
                }
            })

        // Connecting renders by itself; render explicitly at the same time.
        document.body.appendChild(form)
        await Promise.all([form.render('first'), form.render('second')])
        // Wait for the queued, connection-triggered render cycle as well.
        await timeout()
        await form.lock.acquire('render')
        await form.lock.release('render')

        expect(maximumRunning).toStrictEqual(1)
        expect(processRenderingSpy).toHaveBeenCalledTimes(3)
        expect(Object.keys(form.inputConfigurations)).toStrictEqual(['x', 'y'])
        expect(form.pending).toStrictEqual(false)

        form.remove()
    })
    test('rendering can be prevented', async (): Promise<void> => {
        const form = createForm()
        form.innerHTML = '<input name="x">'
        const events = recordEvents(form, ['initialize'])

        let renderEvent: Event | null = null
        form.addEventListener('render', (event: Event) => {
            renderEvent = event
            event.preventDefault()
        })

        await form.render()

        expect(renderEvent).toHaveProperty('cancelable', true)
        expect(form.inputConfigurations).toStrictEqual({})
        expect(form.pending).toStrictEqual(true)
        expect(events).toHaveLength(0)
    })
    test('rendering can be disabled', async (): Promise<void> => {
        const form = createForm()
        const events = recordEvents(form, ['initialize'])

        AgileForm.doRender = false
        try {
            await form.render()
        } finally {
            AgileForm.doRender = true
        }

        expect(form.pending).toStrictEqual(true)
        expect(events).toHaveLength(0)
    })
})

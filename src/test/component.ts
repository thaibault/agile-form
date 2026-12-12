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

import type {Configuration, Evaluation} from '../type'

import {copy, timeout} from 'clientnode'

import {describe, expect, test} from '@jest/globals'

import AgileForm, {api} from '../index'

import {createFormElement, name} from './environment'
// endregion
describe('api', () => {
    test('api definitions', () => {
        expect(api).toBeDefined()
        expect(api).toHaveProperty('component', AgileForm)

        expect(document.createElement(name)).toBeInstanceOf(AgileForm)
    })
})
describe('AgileForm', (): void => {
    test('custom element definition', () => {
        const form = createFormElement()
        document.body.appendChild(form)

        expect(form).toBeDefined()
    })
    test('attribute configuration', async () => {
        const form = createFormElement()
        document.body.appendChild(form)

        form.setAttribute('configuration', '{value: 2}')
        await timeout()

        expect(form).toHaveProperty('configuration.value', 2)
        expect(form).toHaveProperty('resolvedConfiguration.value', 2)

        // Delimited attribute names are resolved too.
        form.setAttribute('dynamic-configuration', '{value: 3}')
        await timeout()

        expect(form).toHaveProperty('resolvedConfiguration.value', 3)
    })
    test('input names', async (): Promise<void> => {
        const form = createFormElement()
        document.body.appendChild(form)

        const input: HTMLElement = document.createElement('text-input')
        input.setAttribute('name', 'first-name')
        form.appendChild(input)
        await form.render()

        expect(form.inputNames).toStrictEqual(['first-name'])
        expect(form.determineTemplateEvaluationScope())
            .toHaveProperty(['first-name', 'name'], 'first-name')
    })
    test('triggerModelUpdate', async (): Promise<void> => {
        const form = createFormElement()

        const input = document.createElement('text-input') as
            HTMLElement & {changeTrigger: () => void}
        input.changeTrigger = (): void => {
            // Returns nothing.
        }
        form.inputConfigurations = {a: {
            domNodes: [input], name: 'a', properties: {}
        } as unknown as AgileForm['inputConfigurations'][string]}

        await expect(form.triggerModelUpdate('a')).resolves.toBeUndefined()
    })
    test('input connections', async (): Promise<void> => {
        const form = createFormElement()
        document.body.appendChild(form)

        expect(form).toHaveProperty('inputConfigurations', {})

        const input: HTMLElement = document.createElement('text-input')
        const inputName = 'test'
        input.setAttribute('name', inputName)
        form.appendChild(input)
        await form.render()

        expect(form.inputConfigurations).toHaveProperty('test.domNode', input)
        expect(form.inputConfigurations)
            .toHaveProperty('test.domNodes', [input])
        expect(form.inputConfigurations)
            .toHaveProperty('test.dependsOn', ['test'])
        expect(form.inputConfigurations).toHaveProperty('test.name', 'test')
        expect(form.inputConfigurations).toHaveProperty('test.properties', {})
        expect(form.inputConfigurations).toHaveProperty('test.shown', true)

        form.resolvedConfiguration.inputs[inputName] = {}
        await form.render()
        expect(form.inputConfigurations)
            .toHaveProperty([inputName, 'domNode'], input)
    })
    // region configuration
    test('normalizeURLConfiguration', (): void => {
        const form = createFormElement()

        expect(form.self.normalizeURLConfiguration({})).toStrictEqual({})

        expect(form.self.normalizeURLConfiguration({a: 2}))
            .toStrictEqual({a: 2})

        expect(form.self.normalizeURLConfiguration({a: 2, model: {b: {}}}))
            .toStrictEqual({a: 2, inputs: {b: {properties: {}}}})

        expect(form.self.normalizeURLConfiguration({
            a: 2, model: {b: {
                mutable: false,
                writable: false,
                selection: [],
                value: 3,
                nullable: false
            }}
        }))
            .toStrictEqual({
                a: 2, inputs: {b: {properties: {
                    disabled: true,
                    required: true,
                    selection: [],
                    value: 3
                }}}
            })
    })
    test('normalizeConfiguration', (): void => {
        const form = createFormElement()

        expect(form.self.normalizeConfiguration({})).toStrictEqual({
            evaluations: [], tag: {values: []}
        })

        expect(form.self.normalizeConfiguration({
            evaluations: ['a', '5'], tags: 'tag-a'
        } as unknown as Configuration)).toStrictEqual({
            evaluations: [['a', '5']], tag: {values: ['tag-a']}
        })

        expect(form.self.normalizeConfiguration({
            evaluations: [['a', '5'], ['b', '4']],
            tag: {values: 'tag-a'},
            tags: ['tag-b']
        } as unknown as Configuration)).toStrictEqual({
            evaluations: [['a', '5'], ['b', '4']],
            tag: {values: ['tag-a', 'tag-b']}
        })

        expect(form.self.normalizeConfiguration({
            evaluations: [['a', '4']],
            tag: {values: ['tag-a', 'tag-c']},
            tags: ['tag-b']
        } as unknown as Configuration)).toStrictEqual({
            evaluations: [['a', '4']],
            tag: {values: ['tag-a', 'tag-c', 'tag-b']}
        })
    })
    test('normalizeEvaluations', (): void => {
        const form = createFormElement()

        expect(form.self.normalizeEvaluations([])).toStrictEqual([])
        expect(form.self.normalizeEvaluations([{}])).toStrictEqual([])
        expect(form.self.normalizeEvaluations({})).toStrictEqual([])
        expect(form.self.normalizeEvaluations(
            {base: {evaluations: [], order: 0}}
        )).toStrictEqual([])

        expect(form.self.normalizeEvaluations([['a', 1]]))
            .toStrictEqual([['a', 1]])
        expect(form.self.normalizeEvaluations({
            a: {
                order: -1,
                evaluations: {a: 1}
            },
            b: {
                order: 0,
                evaluations: ['b', '1 + 1']
            },
            c: {
                order: 100,
                evaluations: ['c', '2 + 1']
            }
        }))
            .toStrictEqual([['a', 1], ['b', '1 + 1'], ['c', '2 + 1']])
    })
    test('mergeConfiguration', (): void => {
        const form = createFormElement()

        const initialConfiguration: Configuration =
            copy(form.resolvedConfiguration)

        form.mergeConfiguration({})
        expect(form.resolvedConfiguration).toStrictEqual(initialConfiguration)

        form.mergeConfiguration({a: 2} as unknown as Configuration)
        expect(form.resolvedConfiguration)
            .toStrictEqual({...initialConfiguration, a: 2})

        form.mergeConfiguration(
            {evaluations: ['a', '2']} as unknown as Configuration
        )
        expect(form.resolvedConfiguration.evaluations).toStrictEqual(
            [
                ...initialConfiguration.evaluations as Array<Evaluation>,
                ['a', '2']
            ]
        )
    })
    test('resolveConfiguration', (): void => {
        const form = createFormElement()

        const initialConfiguration: Configuration =
            copy(form.resolvedConfiguration)

        form.resolveConfiguration()
        expect(form.resolvedConfiguration).toStrictEqual(initialConfiguration)

        form.additionalConfiguration = {a: 2} as unknown as Configuration
        form.resolveConfiguration()
        expect(form.resolvedConfiguration)
            .toStrictEqual({...initialConfiguration, a: 2})
    })
    test('getConfigurationFromURL', (): void => {
        const form = createFormElement()

        expect(form.getConfigurationFromURL()).toStrictEqual(null)

        form.queryParameters[form.resolvedConfiguration.name] = '{}'
        const configuration = form.getConfigurationFromURL()
        if (configuration)
            expect(Object.keys(configuration))
                .toHaveProperty('length', 0)

        form.queryParameters[form.resolvedConfiguration.name] = '{"a": 2}'
        expect(form.getConfigurationFromURL()).toStrictEqual({})

        form.resolvedConfiguration.urlConfigurationMask =
            {exclude: false, include: true}
        form.queryParameters[form.resolvedConfiguration.name] = '{"a": 2}'
        expect(form.getConfigurationFromURL()).toStrictEqual({a: 2})

        form.resolvedConfiguration.urlConfigurationMask =
            {exclude: true, include: true}
        form.queryParameters[form.resolvedConfiguration.name] = '{"a": 2}'
        expect(form.getConfigurationFromURL()).toStrictEqual({})

        form.resolvedConfiguration.urlConfigurationMask =
            {exclude: {a: true}, include: true}
        form.queryParameters[form.resolvedConfiguration.name] = '{"a": 2}'
        expect(form.getConfigurationFromURL()).toStrictEqual({})

        form.resolvedConfiguration.urlConfigurationMask =
            {exclude: false, include: false}
        form.queryParameters[form.resolvedConfiguration.name] = '{"a": 2}'
        expect(form.getConfigurationFromURL()).toStrictEqual({})

        form.resolvedConfiguration.urlConfigurationMask =
            {exclude: false, include: {a: true}}
        form.queryParameters[form.resolvedConfiguration.name] = '{"a": 2}'
        expect(form.getConfigurationFromURL()).toStrictEqual({a: 2})

        // Url parameters are never evaluated as code.
        form.resolvedConfiguration.urlConfigurationMask =
            {exclude: false, include: true}
        for (const parameter of [
            '({}).constructor.constructor("globalThis.pwned = true")()',
            '{a: (globalThis.pwned = true)}',
            '{a: 2}',
            '[1, 2]',
            'null',
            '2',
            '"a"'
        ]) {
            form.queryParameters[form.resolvedConfiguration.name] = parameter
            expect(form.getConfigurationFromURL()).toStrictEqual(null)
        }
        expect(globalThis).not.toHaveProperty('pwned')

        // Code holding parts are removed regardless of the url mask.
        form.queryParameters[form.resolvedConfiguration.name] =
            JSON.stringify({
                a: 2,
                actions: {a: {code: 'globalThis.pwned = true'}},
                constraints: [{evaluation: 'globalThis.pwned = true'}],
                evaluations: [['a', 'globalThis.pwned = true']],
                expressions: [['a', 'globalThis.pwned = true']],
                inputs: {a: {
                    dynamicExtendExpressions: {
                        disabled: 'globalThis.pwned = true'
                    },
                    properties: {value: 'a'},
                    showIfExpression: 'globalThis.pwned = true'
                }},
                target: {
                    options: {body: {__evaluate__: 'globalThis.pwned = 1'}},
                    url: {__execute__: 'return globalThis.pwned = true'}
                },
                targetActions: {a: {code: 'globalThis.pwned = true'}}
            })
        expect(form.getConfigurationFromURL()).toStrictEqual({
            a: 2,
            inputs: {a: {properties: {value: 'a'}}},
            target: {options: {body: {}}, url: {}}
        })
        expect(globalThis).not.toHaveProperty('pwned')
    })
    // endregion
})

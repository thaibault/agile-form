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

import type {Action, TargetAction} from '../type'

import {describe, expect, test} from '@jest/globals'

import {
    createForm, createInputConfiguration, logError, logWarn
} from './environment'
// endregion
describe('AgileForm expression compiler', (): void => {
    test('preCompileGenericEvaluations', (): void => {
        const form = createForm()
        form.resolvedConfiguration.evaluations = [
            ['a', '1 + 1'],
            ['b', 'a * 2'],
            ['c', 5],
            ['d', 'notDefined.property'],
            ['e', '(']
        ]

        form.preCompileGenericEvaluations()
        expect(form.evaluations.map(([evaluationName]) => evaluationName))
            .toStrictEqual(['a', 'b', 'c', 'd', 'e'])

        form.runEvaluations()
        expect(form._evaluationResults)
            .toStrictEqual([2, 4, 5, undefined, undefined])
        expect(logError).toHaveBeenCalled()
    })
    test('preCompileActions', async (): Promise<void> => {
        const form = createForm()
        form.resolvedConfiguration.actions = {
            a: {code: '1 + 2'},
            b: {code: 'fallback'},
            c: {code: 'Promise.resolve(event.type + action.name)'},
            d: {code: 'notDefined()'}
        } as unknown as Mapping<Action>

        form.preCompileActions()
        const actions = form.resolvedConfiguration.actions

        expect(actions.a.name).toStrictEqual('a')
        expect(actions.b.run).toBeUndefined()

        const event = new Event('click')
        await actions.a.run?.(event, actions.a)
        await actions.c.run?.(event, actions.c)
        await actions.d.run?.(event, actions.d)

        expect(form.actionResults).toStrictEqual({a: 3, c: 'clickc'})
        expect(logError).toHaveBeenCalled()
    })
    test('preCompileTargetActions', (): void => {
        const form = createForm()
        form.resolvedConfiguration.targetActions = {
            a: {code: 'valid', target: '/a'},
            b: {code: 'fallback', target: '/b'},
            c: {code: 'notDefined()', target: '/c'}
        } as unknown as Mapping<TargetAction>

        form.preCompileTargetActions()
        const actions = form.resolvedConfiguration.targetActions

        expect(actions.a.name).toStrictEqual('a')
        expect(actions.b.indicator).toBeUndefined()

        expect(actions.a.indicator?.()).toBeNull()
        form.valid = true
        expect(actions.a.indicator?.()).toStrictEqual(true)

        expect(actions.c.indicator?.()).toBeUndefined()
        expect(logError).toHaveBeenCalled()
    })
    test('preCompileExpressions', (): void => {
        const form = createForm()
        form.inputConfigurations = {
            a: createInputConfiguration('a', {
                dependsOn: [],
                serializerExpression: 'notDefined(value)',
                showIfExpression: 'self.name === "a"',
                transformerExpression: 'value * 2'
            }),
            b: createInputConfiguration('b', {
                dependsOn: ['a'], transformerExpression: 'value + a.name'
            })
        }

        for (const inputName of ['a', 'b'])
            for (const type of ['serializer', 'transformer', 'showIf'])
                form.preCompileExpressions(inputName, type)

        const {a, b} = form.inputConfigurations

        expect(a.transformer?.(3)).toStrictEqual(6)
        expect(a.showIf?.()).toStrictEqual(true)
        expect(a.serializer?.(5)).toStrictEqual(5)
        expect(logWarn).toHaveBeenCalled()

        expect(b.transformer?.('x')).toStrictEqual('xa')
        expect(b.serializer).toBeUndefined()
        expect(b.showIf).toBeUndefined()
    })
    test('preCompileDynamicExtendStructure', (): void => {
        const form = createForm()
        form.inputConfigurations = {
            a: createInputConfiguration('a'),
            b: createInputConfiguration('b', {
                dependsOn: ['a'],
                dynamicExtendExpressions: {
                    broken: 'notDefined()',
                    disabled: (_event: Event, scope: unknown): boolean =>
                        (scope as Mapping<unknown>).eventName === 'change',
                    label: 'selfName + a.name',
                    value: 'eventName'
                }
            })
        }

        form.preCompileDynamicExtendStructure('a')
        expect(form.inputConfigurations.a.dynamicExtend).toBeUndefined()

        form.preCompileDynamicExtendStructure('b')
        const dynamicExtend = form.inputConfigurations.b.dynamicExtend as
            Mapping<(event: Event) => unknown>
        const event = new Event('change')

        expect(dynamicExtend.value(event)).toStrictEqual('change')
        expect(dynamicExtend.label(event)).toStrictEqual('ba')
        expect(dynamicExtend.disabled(event)).toStrictEqual(true)
        expect(dynamicExtend.disabled(new Event('input')))
            .toStrictEqual(false)
        expect(dynamicExtend.broken(event)).toBeUndefined()
        expect(logError).toHaveBeenCalled()
    })
    test('preCompileConfigurationExpressions', (): void => {
        const form = createForm()
        form.resolvedConfiguration.evaluations = [['a', '2']]
        form.inputConfigurations = {
            b: createInputConfiguration('b', {transformerExpression: 'a'}),
            c: createInputConfiguration(
                'c', {dependsOn: 'b' as unknown as Array<string>}
            )
        }

        form.preCompileConfigurationExpressions()
        form.runEvaluations()

        expect(form.inputConfigurations.b.dependsOn).toStrictEqual([])
        expect(form.inputConfigurations.c.dependsOn).toStrictEqual(['b'])
        expect(form.inputConfigurations.b.transformer?.(1)).toStrictEqual(2)
    })
})

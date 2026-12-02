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

import type {InputConfiguration} from '../type'

import {describe, expect, jest, test} from '@jest/globals'

import AgileForm from '../index'

import {
    createDomNode, createForm, createInputConfiguration, logError
} from './environment'
// endregion
describe('AgileForm input updates', (): void => {
    /**
     * Creates a form with two inputs depending on each other (as in
     * prototyping mode) whose "disabled" state is derived dynamically.
     * @param deriveX - Derives "x" state from "y" configuration.
     * @param deriveY - Derives "y" state from "x" configuration.
     * @returns Created form.
     */
    const createMutuallyDependentForm = (
        deriveX: (y: InputConfiguration) => unknown,
        deriveY: (x: InputConfiguration) => unknown
    ): AgileForm => {
        const form = createForm()
        form.inputConfigurations = {
            x: createInputConfiguration('x', {
                dependsOn: ['x', 'y'], domNodes: [createDomNode()]
            }),
            y: createInputConfiguration('y', {
                dependsOn: ['x', 'y'], domNodes: [createDomNode()]
            })
        }
        const {x, y} = form.inputConfigurations
        x.dynamicExtend = {disabled: () => deriveX(y)}
        y.dynamicExtend = {disabled: () => deriveY(x)}
        form.createDependencyMapping()

        return form
    }

    test('dependent inputs are updated until nothing changes', async (
    ): Promise<void> => {
        const form = createMutuallyDependentForm(
            () => true, (x: InputConfiguration) => x.properties.disabled
        )

        expect(await form.updateInput('x', new Event('change')))
            .toStrictEqual(true)

        const {x, y} = form.inputConfigurations
        expect(x.properties.disabled).toStrictEqual(true)
        expect(y.properties.disabled).toStrictEqual(true)
        expect(y.domNodes[0].disabled).toStrictEqual(true)
        expect(logError).not.toHaveBeenCalled()
    })
    test('endlessly changing inputs are stopped', async (): Promise<
        void
    > => {
        const form = createMutuallyDependentForm(
            (y: InputConfiguration) => !y.properties.disabled,
            (x: InputConfiguration) => x.properties.disabled
        )
        const updateInput = jest.spyOn(form, 'updateInput')
        const maximumNumberOfChanges =
            AgileForm.maximumNumberOfInputChangesPerUpdate
        AgileForm.maximumNumberOfInputChangesPerUpdate = 20

        try {
            await form.updateInput('x', new Event('change'))

            expect(logError).toHaveBeenCalledTimes(1)
            expect(logError.mock.calls[0].join(' ')).toContain(
                'Stopped updating inputs triggered by event "change" after ' +
                '20 changes'
            )
            expect(logError.mock.calls[0].join(' '))
                .toMatch(/Last changed inputs: "[xy]", "[xy]"/)
            /*
                Each change updates both dependent inputs, so the whole
                cascade has to stop instead of exploding beneath the limit.
            */
            expect(updateInput.mock.calls.length).toBeLessThanOrEqual(
                1 + 2 * (AgileForm.maximumNumberOfInputChangesPerUpdate + 1)
            )

            // A new update starts a new cascade.
            await form.updateAllInputs(new Event('input'))
            expect(logError).toHaveBeenCalledTimes(2)
            expect(logError.mock.calls[1].join(' '))
                .toContain('triggered by event "input"')
        } finally {
            AgileForm.maximumNumberOfInputChangesPerUpdate =
                maximumNumberOfChanges
        }
    })
})

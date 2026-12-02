// -*- coding: utf-8 -*-
/** @module agileFormParts/compile */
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
import type {CompilationResult, Mapping, TemplateFunction} from 'clientnode'

import type {AgileForm} from '../index'
import type {Action, Evaluation, InputConfiguration} from '../type'

import {
    compile,
    convertToValidVariableName,
    isFunction,
    isObject,
    represent,
    UTILITY_SCOPE,
    UTILITY_SCOPE_VALUES
} from 'clientnode'

import {log} from './environment'
// endregion
/**
 * Form properties and methods needed to pre-compile expressions and to
 * determine their evaluation scopes.
 */
export type CompileForm = Pick<
    AgileForm,
    'actionResults' |
    'determinedTargetURL' |
    'determineEventName' |
    'determineStateURL' |
    '_evaluationResults' |
    'evaluations' |
    'getData' |
    'initialResponse' |
    'inputConfigurations' |
    'inputNames' |
    'invalid' |
    'invalidConstraint' |
    'latestResponse' |
    'message' |
    'onceSubmitted' |
    'pending' |
    'preCompileActions' |
    'preCompileDynamicExtendStructure' |
    'preCompileExpressions' |
    'preCompileGenericEvaluations' |
    'preCompileTargetActions' |
    'queryParameters' |
    'resolvedConfiguration' |
    'response' |
    'scope' |
    'self' |
    'valid'
>
/**
 * Pre-compiles a specified given expression for a given field.
 * @param form - Form instance owning the expressions to compile.
 * @param name - Field name to pre-compile their expression.
 * @param type - Indicates which expression type should be compiled.
 */
export const preCompileExpressions = (
    form: CompileForm,
    name: string,
    type = 'transformer'
): void => {
    const typeName = `${type}Expression` as 'transformerExpression'

    const configuration: InputConfiguration = form.inputConfigurations[name]

    if (configuration[typeName]) {
        const code = configuration[typeName]
        const {error, scopeNames, templateFunction} = compile(
            code,
            {scope: form.self.baseScopeNames.concat(
                'self',
                'value',
                form.evaluations.map(
                    (evaluation: Evaluation): string => evaluation[0]
                ),
                configuration.dependsOn || []
            )}
        )

        if (error)
            void log.error(
                `Failed to compile "${typeName}" "${name}": ${error}`
            )

        configuration[type as 'transformer'] = (
            value: unknown
        ): unknown => {
            try {
                return templateFunction(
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

                    configuration,
                    value,
                    ...form._evaluationResults,
                    ...(configuration.dependsOn || [])
                        .map((name: string): InputConfiguration =>
                            form.inputConfigurations[name]
                        )
                )
            } catch (error) {
                void log.warn(
                    `Failed running "${typeName}" "${code}" for field`,
                    `field "${name}" with bound names`,
                    `"${scopeNames.join('", "')}": "${represent(error)}".`
                )
            }

            return value
        }
    }
}
/**
 * Pre-compiles specified given dynamic extend expressions for a given
 * field.
 * @param form - Form instance owning the expressions to compile.
 * @param name - Field name to pre-compile their expression.
 */
export const preCompileDynamicExtendStructure = (
    form: CompileForm,
    name: string
): void => {
    const configuration: InputConfiguration = form.inputConfigurations[name]

    if (!configuration.dynamicExtendExpressions)
        return

    configuration.dynamicExtend = {}
    for (const [subName, expression] of Object.entries(
        configuration.dynamicExtendExpressions
    )) {
        const code: ((event: Event, scope: unknown) => unknown) | string =
            expression

        const originalScopeNames: Array<string> =
            form.self.baseScopeNames.concat(
                'event',
                'eventName',
                'scope',
                'selfName',
                'self',
                form.evaluations.map(
                    (evaluation: Evaluation): string => evaluation[0]
                ),
                configuration.dependsOn || []
            )
        let scopeNames: Array<string>
        let templateFunction: TemplateFunction<unknown>

        if (typeof code === 'string') {
            const result: CompilationResult<unknown> =
                compile<unknown>(code, {scope: originalScopeNames})

            scopeNames = result.scopeNames
            templateFunction = result.templateFunction

            if (result.error)
                void log.error(
                    `Failed to compile "dynamicExtendExpression" for`,
                    `property "${subName}" in field "${name}":`,
                    result.error
                )
        } else
            scopeNames = originalScopeNames.map((name: string): string =>
                convertToValidVariableName(name)
            )

        configuration.dynamicExtend[subName] = (event: Event): unknown => {
            const scope: Mapping<unknown> = {}
            const context: Array<unknown> = [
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

                event,
                form.determineEventName(event),
                scope,
                name,
                configuration,
                ...form._evaluationResults,
                ...(configuration.dependsOn || [])
                    .map((name: string): InputConfiguration =>
                        form.inputConfigurations[name]
                    )
            ]

            let index = 0
            for (const name of scopeNames) {
                scope[name] = context[index]
                index += 1
            }

            try {
                return isFunction(code) ?
                    code(event, scope) :
                    templateFunction(...context)
            } catch (error) {
                void log.error(
                    `Failed running "dynamicExtendExpression"`,
                    `"${code as string}" for property "${subName}" in`,
                    `field "${name}" with bound names`,
                    `"${scopeNames.join('", "')}": "${represent(error)}".`
                )
            }
        }
    }
}
/**
 * Pre-compiles all specified action expressions.
 * @param form - Form instance owning the expressions to compile.
 */
export const preCompileActions = (form: CompileForm): void => {
    const originalScopeNames: Array<string> = form.self.baseScopeNames
        .concat(
            'event',
            'action',
            form.evaluations.map(
                (evaluation: Evaluation): string => evaluation[0]
            ),
            form.inputNames
        )

    for (const [name, action] of Object.entries(
        form.resolvedConfiguration.actions
    )) {
        if (!action.name)
            action.name = name

        const code: string = action.code
        if (!action.run && code.trim() === 'fallback')
            continue

        const {error, scopeNames, templateFunction} =
            compile(code, {scope: originalScopeNames})
        if (error)
            void log.error(
                `Failed to compile action expression "${name}": ${error}`
            )

        action.run = async (
            event: Event, action: Action
        ): Promise<void> => {
            try {
                const result: unknown = templateFunction(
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

                    event,
                    action,

                    ...form._evaluationResults,
                    ...form.inputNames.map((
                        name: string
                    ): InputConfiguration => form.inputConfigurations[name])
                )

                form.actionResults[name] =
                    isObject(result) &&
                    ((v: object): v is Promise<unknown> => 'then' in v)(
                        result
                    ) ?
                        await result :
                        result
            } catch (error) {
                void log.error(
                    `Failed running action "${name}" expression`,
                    `"${code}" with bound names`,
                    `"${scopeNames.join('", "')}": "${represent(error)}".`
                )
            }
        }
    }
}
/**
 * Pre-compiles all specified target action expressions.
 * @param form - Form instance owning the expressions to compile.
 */
export const preCompileTargetActions = (form: CompileForm): void => {
    const originalScopeNames: Array<string> = form.self.baseScopeNames
        .concat(
            form.evaluations.map(
                (evaluation: Evaluation): string => evaluation[0]
            ),
            form.inputNames
        )

    for (const [name, action] of Object.entries(
        form.resolvedConfiguration.targetActions
    )) {
        if (!action.name)
            action.name = name

        const code: string = action.code
        if (!action.indicator && code.trim() === 'fallback')
            continue

        const {error, scopeNames, templateFunction} =
            compile(code, {scope: originalScopeNames})
        if (error)
            void log.error(
                `Failed to compile target action expression "${name}":`,
                error
            )

        action.indicator = (): unknown => {
            try {
                return templateFunction(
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

                    ...form._evaluationResults,
                    ...form.inputNames.map((
                        name: string
                    ): InputConfiguration => form.inputConfigurations[name])
                )
            } catch (error) {
                void log.error(
                    `Failed running target action "${name}" expression`,
                    `"${code}" with bound names`,
                    `"${scopeNames.join('", "')}": "${represent(error)}".`
                )
            }
        }
    }
}
/**
 * Pre-compiles all specified generic evaluations.
 * @param form - Form instance owning the expressions to compile.
 */
export const preCompileGenericEvaluations = (form: CompileForm): void => {
    form.evaluations = []

    const names: Array<string> =
        form.evaluations.map((evaluation: Evaluation): string =>
            evaluation[0]
        )

    for (
        const evaluation of form.resolvedConfiguration.evaluations as
            Array<Evaluation>
    ) {
        const [name, code] = evaluation

        if (typeof code !== 'string') {
            form.evaluations.push([name, code])
            names.push(name)

            continue
        }

        const {error, scopeNames, templateFunction} = compile(
            code,
            {scope: form.self.baseScopeNames.concat(
                names, form.inputNames
            )}
        )
        if (error)
            void log.error(
                `Failed to compile generic expression "${name}": ${error}`
            )

        /*
            NOTE: An expression cannot reference itself; so we are adding
            corresponding scope name after compiling (successfully).
        */
        names.push(name)

        form.evaluations.push([name, (): unknown => {
            try {
                return templateFunction(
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

                    ...form._evaluationResults,
                    ...form.inputNames.map(
                        (name: string): InputConfiguration =>
                            form.inputConfigurations[name]
                    )
                )
            } catch (error) {
                void log.error(
                    `Failed running generic expression "${name}"`,
                    `"${code}" with bound names`,
                    `"${scopeNames.join('", "')}": "${represent(error)}"`
                )
            }
        }])
    }
}
/**
 * Pre-compiles all specified expressions given by the current
 * configuration.
 * @param form - Form instance owning the expressions to compile.
 */
export const preCompileConfigurationExpressions = (form: CompileForm) => {
    form.preCompileGenericEvaluations()
    form.preCompileActions()
    form.preCompileTargetActions()

    for (const [name, configuration] of Object.entries(
        form.inputConfigurations
    )) {
        configuration.dependsOn =
            ([] as Array<string>).concat(configuration.dependsOn || [])

        for (const type of ['serializer', 'transformer', 'showIf'])
            form.preCompileExpressions(name, type)

        form.preCompileDynamicExtendStructure(name)
    }
}
/**
 * Determines a simple scope for partial configuration evaluations.
 * @param form - Form instance owning the expressions to compile.
 * @returns Scope.
 */
export const determineConfigurationEvaluationScope = (
    form: CompileForm
): Mapping<unknown> => {
    return {
        ...UTILITY_SCOPE,
        determineStateURL: form.determineStateURL,
        queryParameters: form.queryParameters,

        ...Object.fromEntries(
            form.evaluations
                .map((evaluation: Evaluation): string => evaluation[0])
                .map((name: string, index: number): [string, unknown] =>
                    [name, form._evaluationResults[index]]
                )
        ),

        ...Object.fromEntries(form.inputNames.map(
            (name: string): [string, InputConfiguration] =>
                [name, form.inputConfigurations[name]]
        )),

        ...form.resolvedConfiguration
    }
}
/**
 * Determines the scope for template evaluations. It contains the form
 * state, responses, some helper functions, utility scope values,
 * evaluation results and all input configurations.
 * @param form - Form instance owning the expressions to compile.
 * @returns Scope.
 */
export const determineTemplateEvaluationScope = (
    form: CompileForm
): Mapping<unknown> => {
    const scope: Mapping<unknown> = {}
    const keys: Array<string> = form.self.baseScopeNames.concat(
        form.evaluations.map(
            (evaluation: Evaluation): string => evaluation[0]
        ),
        form.inputNames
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

        ...form._evaluationResults,
        ...form.inputNames.map((name: string): InputConfiguration =>
            form.inputConfigurations[name]
        )
    ]

    for (let index = 0; index < keys.length; index += 1)
        scope[keys[index]] = values[index]

    return scope
}

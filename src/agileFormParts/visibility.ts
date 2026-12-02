// -*- coding: utf-8 -*-
/** @module agileFormParts/visibility */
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
import type {Mapping} from 'clientnode'

import type {AgileForm} from '../index'
import type {AnnotatedDomNode, InputConfiguration} from '../type'

import {
    fadeIn as fadeInDomNode, fadeOut as fadeOutDomNode, timeout
} from 'clientnode'

import {log} from './environment'
// endregion
/**
 * Form properties and methods needed to update visibility states.
 */
export type VisibilityForm = Pick<
    AgileForm,
    'determineTemplateEvaluationScope' |
    'evaluateDomNodeTemplate' |
    'fadeIn' |
    'fadeOut' |
    'groups' |
    'hide' |
    'inputConfigurations' |
    'message' |
    'resetInput' |
    'resolvedConfiguration' |
    'scrollAndFocus' |
    'show' |
    'spinner' |
    'statusMessageBoxes' |
    'updateGroupContent'
>
/**
 * Fades out given dom node.
 * @param form - Form instance owning the dom nodes.
 * @param domNode - Node to fade.
 * @param durationInMilliseconds - Duration of animation.
 */
export const fadeOut = async (
    form: VisibilityForm,
    domNode: AnnotatedDomNode,
    durationInMilliseconds?: number
): Promise<void> => {
    const style = domNode.style

    domNode.oldDisplay = style.display || 'initial'
    if (domNode.oldDisplay === 'none')
        delete domNode.oldDisplay

    if (!form.resolvedConfiguration.animation) {
        domNode.style.display = 'none'

        return
    }

    const oldPosition: string = domNode.style.position
    /*
        Make this element absolute at current position to potentially
        fade other elements in at overlapping position.
    */
    domNode.style.position = 'absolute'

    await fadeOutDomNode(domNode, durationInMilliseconds)

    domNode.style.display = 'none'
    domNode.style.position = oldPosition
}
/**
 * Fades out given dom node.
 * @param form - Form instance owning the dom nodes.
 * @param domNode - Node to fade.
 * @param durationInMilliseconds - Duration of animation.
 */
export const fadeIn = async (
    form: VisibilityForm,
    domNode: AnnotatedDomNode,
    durationInMilliseconds?: number
): Promise<void> => {
    domNode.style.display = domNode.oldDisplay || 'block'

    if (!form.resolvedConfiguration.animation) {
        domNode.style.opacity = '1'
        return
    }

    /*
        NOTE: It is necessary to flush display changes to DOM before
        starting the transition. Otherwise, we would visually skip the
        transition.
    */
    await timeout()

    await fadeInDomNode(domNode, durationInMilliseconds)
}
/**
 * Adds given dom nodes visual representation.
 * @param form - Form instance owning the dom nodes.
 * @param domNode - Node to show.
 */
export const show = async (
    form: VisibilityForm,
    domNode: AnnotatedDomNode
): Promise<void> => {
    await form.fadeIn(domNode)

    domNode.removeAttribute('aria-hidden')
}
/**
 * Removes given dom nodes visual representation.
 * @param form - Form instance owning the dom nodes.
 * @param domNode - Node to hide.
 */
export const hide = async (
    form: VisibilityForm,
    domNode: AnnotatedDomNode
): Promise<void> => {
    await form.fadeOut(domNode)

    domNode.setAttribute('aria-hidden', 'true')
}
/**
 * Shows the spinner.
 * @param form - Form instance owning the dom nodes.
 */
export const showSpinner = (form: VisibilityForm) => {
    if (form.spinner.length) {
        for (const domNode of form.spinner)
            void form.show(domNode)

        void form.scrollAndFocus(form.spinner[0])
    }
}
/**
 * Hides the spinner.
 * @param form - Form instance owning the dom nodes.
 */
export const hideSpinner = (form: VisibilityForm) => {
    for (const domNode of form.spinner)
        void form.hide(domNode)
}
/**
 * Updates given field (by name) visibility state.
 * @param form - Form instance owning the dom nodes.
 * @param name - Field name to update.
 * @returns A promise resolving to a boolean value indicating whether a
 * visibility change happened.
 */
export const updateInputVisibility = async (
    form: VisibilityForm,
    name: string
): Promise<boolean> => {
    const inputConfiguration: InputConfiguration =
        form.inputConfigurations[name]

    const oldState: boolean | undefined = inputConfiguration.shown

    inputConfiguration.shown =
        !inputConfiguration.showIf ||
        Boolean(inputConfiguration.showIf() as unknown)
    for (const domNode of form.inputConfigurations[name].domNodes)
        domNode.shown = inputConfiguration.shown

    if (inputConfiguration.shown !== oldState) {
        if (form.resolvedConfiguration.debug)
            if (Boolean(oldState) === oldState)
                void log.debug(
                    `Update input "${name}" visibility state from`,
                    `"${oldState ? 'show' : 'hide'}" to`,
                    `"${inputConfiguration.shown ? 'show' : 'hide'}".`
                )
            else
                void log.debug(
                    `Initialize input "${name}" visibility state to`,
                    `"${inputConfiguration.shown ? 'show' : 'hide'}".`
                )

        if (inputConfiguration.shown || form.resolvedConfiguration.showAll)
            for (const domNode of form.inputConfigurations[name].domNodes)
                void form.show(domNode)
        else {
            if (inputConfiguration.valuePersistence === 'resetOnHide')
                await form.resetInput(name)

            for (const domNode of form.inputConfigurations[name].domNodes)
                void form.hide(domNode)
        }

        return true
    }

    /*
    void log.debug(
        `Input "${name}" stays in visibility state`,
        `"${oldState ? 'show' : 'hide'}".`
    )
    */
    return false
}
/**
 * Updates all group visibility states.
 * @param form - Form instance owning the dom nodes.
 */
export const updateAllGroups = (form: VisibilityForm): void => {
    for (const [domNode, specification] of form.groups) {
        const name: string =
            domNode.getAttribute('name') ??
            domNode.getAttribute('data-name') ??
            'unknown'
        const oldState: boolean | null = domNode.shown

        const shownSubNodes: Array<AnnotatedDomNode> = (
            specification.children.filter((
                node: AnnotatedDomNode
            ): boolean => node.shown)
        )

        specification.showReason = null
        if (specification.showIf) {
            if (specification.showIf(
                shownSubNodes, specification.children
            ))
                specification.showReason = specification.showIfExpression
        } else if (
            shownSubNodes.length || specification.children.length === 0
        )
            specification.showReason = shownSubNodes

        domNode.shown = Boolean(specification.showReason)

        if (domNode.shown === oldState) {
            /*
            void log.debug(
                `Group "${name}" stays in visibility state`,
                `"${oldState ? 'show' : 'hide'}".`
            )
            */
            if (domNode.shown)
                form.updateGroupContent(domNode)

            continue
        }

        if (form.resolvedConfiguration.debug)
            if (Boolean(oldState as unknown) === oldState)
                void log.debug(
                    `Update group "${name}" visibility state from`,
                    `"${oldState ? 'show' : 'hide'}" to`,
                    `"${domNode.shown ? 'show' : 'hide'}".`
                )
            else
                void log.debug(
                    `Initialize group "${name}" visibility state to`,
                    `"${domNode.shown ? 'show' : 'hide'}".`
                )

        if (domNode.shown || form.resolvedConfiguration.showAll) {
            domNode.style.opacity = '0'
            domNode.style.display = 'block'

            if (domNode.shown)
                form.updateGroupContent(domNode)

            void form.fadeIn(domNode)
        } else
            void form.fadeOut(domNode)
    }
}
/**
 * Evaluate dynamic text content.
 * @param form - Form instance owning the dom nodes.
 * @param domNode - Dom node to render its content.
 */
export const updateGroupContent = (
    form: VisibilityForm,
    domNode: AnnotatedDomNode
): void => {
    const scope: Mapping<unknown> = form.determineTemplateEvaluationScope()

    form.evaluateDomNodeTemplate(
        domNode,
        scope,
        {
            applyBindings: true,
            filter: (domNode: Node): boolean => {
                if ((domNode as Partial<Element>).matches)
                    /*
                        NOTE: Avoid updating nested grouped nodes which are
                        managed by their group component.
                    */
                    return !(
                        (domNode as Element).matches(
                            form.resolvedConfiguration.selector.groups
                        ) ||
                        (domNode as Element).matches(
                            form.resolvedConfiguration.selector.inputs
                        )
                    )

                return true
            },
            ignoreComponents: false
        }
    )
}
/**
 * Updates current error message box state.
 * @param form - Form instance owning the dom nodes.
 * @param message - New message string to show.
 */
export const updateMessageBox = (
    form: VisibilityForm,
    message?: null | string
): void => {
    if (typeof message === 'string')
        form.message = message
    else if (message === null)
        form.message = ''

    for (const domNode of form.statusMessageBoxes)
        if (form.message) {
            domNode.style.display = 'block'
            domNode.textContent = form.message
        } else
            domNode.style.display = 'none'
}

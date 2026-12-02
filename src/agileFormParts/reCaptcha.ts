// -*- coding: utf-8 -*-
/** @module agileFormParts/reCaptcha */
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
import type {AgileForm} from '../index'
import type {TargetConfiguration} from '../type'

import {represent} from 'clientnode'

import {log} from './environment'
// endregion
/**
 * Form properties and methods needed to handle re-captcha challenges.
 */
export type ReCaptchaForm = Pick<
    AgileForm,
    'reCaptchaFallbackInput' |
    'reCaptchaFallbackRendered' |
    'reCaptchaPromise' |
    'reCaptchaPromiseResolver' |
    'reCaptchaToken' |
    'resolvedConfiguration' |
    'show' |
    'updateReCaptchaFallbackToken'
>
/**
 * Renders user interaction re-captcha version if the corresponding
 * placeholder is available.
 * @param form - Form instance to handle re-captcha for.
 * @returns A boolean indicating if a fallback node was found to render.
 */
export const updateReCaptchaFallbackToken = (form: ReCaptchaForm): boolean => {
    // NOTE: IE 11 sometimes does not load reCAPTCHA properly.
    if (
        window.grecaptcha as unknown &&
        !(window.grecaptcha.render as unknown) &&
        window.location as unknown
    ) {
        location.reload()

        return false
    }

    if (
        window.grecaptcha as unknown &&
        form.reCaptchaFallbackInput &&
        (
            form.resolvedConfiguration.showAll ||
            form.resolvedConfiguration.reCaptcha.key.v2 &&
            (form.resolvedConfiguration.target as TargetConfiguration).url
        )
    ) {
        form.reCaptchaPromise =
            new Promise((resolve: (result: null | string) => void) => {
                form.reCaptchaPromiseResolver = resolve
            })

        form.reCaptchaFallbackInput.removeAttribute('valid')
        form.reCaptchaFallbackInput.setAttribute('invalid', '')

        if (form.reCaptchaFallbackRendered)
            window.grecaptcha.reset()
        else {
            form.reCaptchaFallbackInput.removeAttribute('dirty')
            form.reCaptchaFallbackInput.setAttribute('pristine', '')

            form.reCaptchaFallbackRendered = true
            /*
                NOTE: We do not have to wait for the re-captcha ready event
                since re-captcha 3 is always triggered first, so we can
                assume it is already there.
            */
            window.grecaptcha.render(
                form.reCaptchaFallbackInput,
                {
                    callback: (token: string): void => {
                        form.reCaptchaToken = token
                        form.reCaptchaPromiseResolver(form.reCaptchaToken)

                        if (!form.reCaptchaFallbackInput)
                            return

                        form.reCaptchaFallbackInput
                            .removeAttribute('invalid')
                        form.reCaptchaFallbackInput
                            .setAttribute('valid', '')

                        form.reCaptchaFallbackInput
                            .removeAttribute('pristine')
                        form.reCaptchaFallbackInput
                            .setAttribute('dirty', '')
                    },
                    sitekey: form.resolvedConfiguration.reCaptcha.key.v2
                }
            )

            void form.show(form.reCaptchaFallbackInput)
        }

        return true
    }

    form.reCaptchaPromise = Promise.resolve(null)

    return false
}
/**
 * Updates internal saved re-captcha token.
 * @param form - Form instance to handle re-captcha for.
 * @returns Promise resolving to challenge token or null if initialization
 * was unsuccessful.
 */
export const updateReCaptchaToken = (
    form: ReCaptchaForm
): Promise<null | string> => {
    if (form.reCaptchaFallbackRendered) {
        form.updateReCaptchaFallbackToken()

        return Promise.resolve(null)
    }

    if (form.reCaptchaToken) {
        // NOTE: If called second time reset initializing promise.
        form.reCaptchaToken = null
        form.reCaptchaPromise =
            new Promise((resolve: (result: null | string) => void) => {
                form.reCaptchaPromiseResolver = resolve
            })
    }

    if (
        window.grecaptcha as unknown &&
        form.resolvedConfiguration.reCaptcha.key.v3 &&
        (form.resolvedConfiguration.target as TargetConfiguration).url
    )
        try {
            window.grecaptcha.ready((): void => {
                window.grecaptcha.execute(
                    form.resolvedConfiguration.reCaptcha.key.v3,
                    form.resolvedConfiguration.reCaptcha.action
                ).then(
                    (token: string) => {
                        form.reCaptchaToken = token
                        form.reCaptchaPromiseResolver(form.reCaptchaToken)
                    },
                    () => {
                        form.reCaptchaToken = null
                        form.reCaptchaPromiseResolver(form.reCaptchaToken)
                    }
                )
            })
        } catch (error) {
            void log.warn(
                `Could not retrieve a re-captcha token:`,
                `"${represent(error)}".`
            )
        }
    else {
        form.reCaptchaToken = null
        form.reCaptchaPromiseResolver(form.reCaptchaToken)
    }

    return form.reCaptchaPromise
}

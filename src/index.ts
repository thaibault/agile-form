// #!/usr/bin/env babel-node
// -*- coding: utf-8 -*-
/** @module agile-form */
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
import type {
    CompilationResult,
    EvaluationResult,
    Mapping,
    Offset,
    PlainObject,
    QueryParameters,
    RecursiveEvaluateable,
    RecursivePartial,
    TemplateFunction,
    UnknownFunction
} from 'clientnode'
import type {
    WebComponentAPI, StaticWebComponent
} from 'web-component-wrapper/type'

import type {
    Action,
    AnnotatedDomNode,
    AnnotatedInputDomNode,
    Configuration,
    Constraint,
    Evaluation,
    FormResponse,
    GivenEvaluations,
    GivenNamedEvaluations,
    GroupSpecification,
    IndicatorFunction,
    InputAnnotation,
    InputConfiguration,
    InputUpdateCascade,
    NormalizedConfiguration,
    ResponseResult,
    StateURL,
    TargetAction,
    TargetConfiguration
} from './type'

import {
    camelCaseToDelimited,
    compile,
    convertToValidVariableName,
    copy,
    debounce,
    evaluate,
    evaluateAsyncDynamicData,
    evaluateSelector,
    evaluateDynamicData,
    extend,
    fadeIn,
    fadeOut,
    getURLParameter,
    globalContext,
    isFunction,
    isObject,
    isPlainObject,
    KEYBOARD_CODES,
    Lock,
    Logger,
    mask,
    represent,
    timeout,
    UTILITY_SCOPE,
    UTILITY_SCOPE_NAMES,
    UTILITY_SCOPE_VALUES
} from 'clientnode'
import {object} from 'clientnode/property-types'
import property from 'web-component-wrapper/decorator'
import Web from 'web-component-wrapper/Web'
// endregion
export const log = new Logger({name: 'agile-form'})
// region components
/**
 * Form handler which accepts a various number of content projected dom nodes
 * to interact with them following a given specification object.
 * @property baseScopeNames - List of generic scope names available in all
 * evaluation environments.
 * @property defaultConfiguration - Holds default extendable configuration
 * object.
 * @property specificationToPropertyMapping - Mapping model specification keys
 * to their corresponding input field property name (if not equal).
 * @property knownPropertyOrdering - Order of known properties to apply on
 * inputs.
 * @property scrollAndFocusTimeoutInMilliseconds - Maximum time to wait for a
 * smooth scroll to end before focusing anyway.
 * @property maximumNumberOfInputChangesPerUpdate - Maximum number of input
 * changes a single update may cascade into before it is stopped (to avoid
 * endless loops of inputs changing each other).
 * @property actionResults - Mapping of action names to their results.
 * @property clearButtons - Reference to form clear button nodes.
 * @property resetButtons - Reference to form reset button nodes.
 * @property spinner - Reference to a spinner dom node.
 * @property statusMessageBoxes - Reference to dom node which holds status
 * messages.
 * @property submitButtons - Reference to submit button nodes.
 * @property truncateButtons - Reference to form truncate buttons.
 * @property dependencyMapping - Mapping from each field to their dependent one.
 * @property groups - Mapping from group dom nodes to containing field names
 * and conditional show if expression.
 * @property determinedTargetURL - Last determined target url.
 * @property initialData - Initialed form input values.
 * @property initialResponse - Initialization server response.
 * @property latestResponse - Last seen server response.
 * @property message - Current error message about unsatisfied given
 * specification.
 * @property response - Current parsed response from send form data.
 * @property inputEventBindings - Holds a mapping from nodes with registered
 * event handlers mapped to their deregistration function.
 * @property inputConfigurations - Mapping from field name to corresponding
 * configuration.
 * @property inputNames - Specified transformer environment variable names.
 * @property invalid - Indicates whether this form has invalid input.
 * @property invalidConstraint - Indicates whether which constraint or none if
 * none where determined as invalid.
 * @property onceSubmitted - Indicates whether this form was submitted once
 * already.
 * @property pending - Indicates whether a request is currently running.
 * @property submitted - Indicates whether this form state was submitted
 * already.
 * @property valid - Indicates whether this form has valid input.
 * @property reCaptchaFallbackInput - Reference to render re-captcha fallback
 * into.
 * @property reCaptchaFallbackRendered - Indicates whether a fallback
 * re-captcha inputs was already rendered.
 * @property reCaptchaPromise - Reference to re-captcha initialization promise.
 * @property reCaptchaPromiseResolver - Reference to re-captcha initialization.
 * @property reCaptchaToken - Last challenge result token promise resolver.
 * @property additionalConfiguration - Holds given configuration object.
 * @property baseConfiguration - Holds given configuration object.
 * @property configuration - Holds given configuration object.
 * @property dynamicConfiguration - Holds given configuration object.
 * @property resolvedConfiguration - Holds given configuration object.
 * @property urlConfiguration - URL given configurations object.
 * @property queryParameters - All determined query parameters.
 * @property lock - Holds lock instance for saving instance-specific locks.
 * @property _evaluationResults - Last known evaluation result cache.
 */
export class AgileForm<
    TElement = HTMLElement,
    ExternalProperties extends Mapping<unknown> = Mapping<unknown>,
    InternalProperties extends Mapping<unknown> = Mapping<unknown>,
    EvaluationScope extends Mapping<unknown> = Mapping<unknown>
> extends Web<TElement, ExternalProperties, InternalProperties> {
    // region properties
    static baseScopeNames = [
        'actionResults',

        'determineStateURL',
        'determinedTargetURL',

        'getData',

        'initialResponse',
        'latestResponse',
        'response',

        'submitted',
        'pending',
        'invalid',
        'valid',
        'invalidConstraint',

        'queryParameters',

        'stateMessage',

        'scope',

        ...UTILITY_SCOPE_NAMES
    ]
    static content = '<form novalidate><slot></slot></form>'
    static defaultConfiguration: RecursiveEvaluateable<Configuration> = {
        actions: {},
        targetActions: {},

        animation: true,
        changedEventNameMapping: {
            button: 'click',
            default: 'change'
        },
        constraints: [],
        data: null,
        debug: false,
        evaluations: [],
        initializeTarget: {
            options: {method: 'GET'},
            url: ''
        },
        inputs: {},
        name: 'aForm',
        offsetInPixel: 85,
        reCaptcha: {
            action: {
                action: 'aForm'
            },
            key: {
                v2: '',
                v3: ''
            },
            secret: '',
            skip: false,
            token: ''
        },
        responseDataWrapperSelector: {
            skipMissingLevel: true,
            path: 'data'
        },
        securityResponsePrefix: `)]}',`,
        selector: {
            groups: '.agile-form__group',
            inputs: `
                button[name], button[data-name],

                file-input, text-input, generic-inputs,
                checkbox-input, slider-input, input,

                select, textarea
            `.replace(/\n+/g, ' ').replace(/  +/g, ' '),
            reCaptchaFallbackInput: '.agile-form__re-captcha-fallback',

            spinner: 'circular-spinner',
            statusMessageBoxes: '.agile-form__status-message',

            submitButtons:
                'button[submit], button[data-submit], [type=submit]',
            clearButtons: 'button[clear], button[data-clear]',
            resetButtons: 'button[reset], button[data-reset], [type=reset]',
            truncateButtons: 'button[truncate], button[data-truncate]'
        },
        showAll: false,
        tag: {
            secret: '',
            values: []
        },
        target: {
            options: {
                body: {__evaluate__: 'targetData'} as
                    unknown as
                    RequestInit['body'],
                cache: 'no-cache',
                /*
                    NOTE: Send user credentials (cookies, basic http
                    authentication, etc.), even for cross-origin calls.
                */
                credentials: 'include',
                headers: {
                    Accept: 'application/json',
                    'Content-Type': 'application/json',
                    'G-Recaptcha-Response': {
                        __evaluate__: 'reCaptcha.token'
                    },
                    'G-Recaptcha-Skip': {
                        __evaluate__: 'reCaptcha.skip'
                    },
                    'G-Recaptcha-Skip-Secret': {
                        __evaluate__: 'reCaptcha.secret '
                    }
                } as unknown as Mapping,
                // NOTE: Not yet supported by chrome: keepalive: keepalive
                method: 'PUT',
                mode: 'cors',
                redirect: 'follow'
            },
            url: ''
        },
        targetData: null,
        urlConfigurationMask: {
            exclude: false,
            include: {
                reCaptcha: {
                    secret: true,
                    skip: true
                },

                tag: true,
                tags: true
            }
        },
        urlConfigurationCharacterLimit: 800,
        version: 1
    }
    static doRender = true
    static inputValueMapping: Mapping<(value: unknown) => unknown> = {
        'slider-input': (value: unknown): number =>
            typeof value === 'number' ? value : 0
    }
    static specificationToPropertyMapping: Mapping<{
        invert?: boolean
        name: string
    }> = {
        /*
            e.g.:

            nullable: {
                invert: true,
                name: 'required'
            }
        */
        }
    static knownPropertyOrdering = [
        'model',
        'name',
        'type',
        'maximum',
        'minimum',
        'maximumLength',
        'maximum-length',
        'minimumLength',
        'minimum-length',
        'pattern',
        'invertedPattern',
        'inverted-pattern',
        'emptyEqualsNull',
        'empty-equals-null',
        'required',
        'selection',
        'suggestionCreator',
        'suggestion-creator',
        'suggestSelection',
        'suggest-selection',
        'default',
        'initialValue'
    ]
    static scrollAndFocusTimeoutInMilliseconds = 1000
    static maximumNumberOfInputChangesPerUpdate = 1000
    static _name = 'AgileForm'

    scope: EvaluationScope = {} as EvaluationScope

    actionResults: Mapping<unknown> = {}

    clearButtons: Array<AnnotatedDomNode> = []
    resetButtons: Array<AnnotatedDomNode> = []
    spinner: Array<AnnotatedDomNode> = []
    statusMessageBoxes: Array<AnnotatedDomNode> = []
    submitButtons: Array<AnnotatedDomNode> = []
    truncateButtons: Array<AnnotatedDomNode> = []

    dependencyMapping: Mapping<Array<string>> = {}

    evaluations: Array<Evaluation> = []

    groups: Array<[AnnotatedDomNode, GroupSpecification]> = []

    determinedTargetURL: null | string = null
    initialData: Mapping<unknown> = {}
    initialResponse: FormResponse | null = null
    latestResponse: FormResponse | null = null
    message = ''
    response: FormResponse | null = null

    inputEventBindings: Mapping<() => void> = {}
    inputConfigurations: Mapping<InputConfiguration> = {}
    inputNames: Array<string> = []

    invalid: boolean | null = null
    invalidConstraint: Constraint | null = null
    onceSubmitted = false
    pending = true
    submitted = false
    valid: boolean | null = null

    reCaptchaFallbackInput: AnnotatedDomNode | null = null
    reCaptchaFallbackRendered = false
    /*
        NOTE: Will be finally initialized when promise is created, so do not
        change order here.
    */
    /**
     * Resolves the re-captcha promise. Does nothing until it is replaced by
     * the promise's resolver when the promise gets created.
     */
    reCaptchaPromiseResolver: (result: null | string) => void =
        () => {
            // Does nothing yet.
        }
    reCaptchaPromise = new Promise<null | string>(
        (resolve: (result: null | string) => void) => {
            this.reCaptchaPromiseResolver = resolve
        }
    )
    reCaptchaToken: null | string = null

    @property({type: object})
        additionalConfiguration: RecursivePartial<Configuration> | undefined
    @property({type: object})
        baseConfiguration: RecursivePartial<Configuration> | undefined
    @property({type: object})
        configuration: RecursivePartial<Configuration> | undefined
    @property({type: object})
        dynamicConfiguration: RecursivePartial<Configuration> | undefined
    resolvedConfiguration: Configuration = {} as Configuration
    urlConfiguration: null | RecursivePartial<Configuration> = null
    queryParameters: QueryParameters

    readonly self = AgileForm

    readonly lock = new Lock()

    _evaluationResults: Array<unknown> = []
    // endregion
    // region live cycle hooks
    /**
     * Defines dynamic getter and setter interface and resolves a configuration
     * object.
     */
    constructor() {
        super()
        /*
            Babel's property declaration transformation overwrites defined
            properties at the end of an implicit constructor. So we have to
            redefine them as long as we want to declare expected component
            interface properties to enable static type checks.
        */
        this.defineGetterAndSetterInterface()

        this.queryParameters = getURLParameter() as QueryParameters

        this.resolveConfiguration()
    }
    /**
     * Parses a given configuration object and delegates to forward them to
     * nested input nodes.
     * @param name - Attribute name which was updates.
     * @param newValue - New updated value.
     */
    async onUpdateAttribute(name: string, newValue: string) {
        await super.onUpdateAttribute(name, newValue)

        if ([
            'baseConfiguration',
            'configuration',
            'dynamicConfiguration',
            'additionalConfiguration'
        ].includes(name))
            this.resolveConfiguration()
    }
    /**
     * Registers new re-captcha token.
     */
    connectedCallback() {
        super.connectedCallback()

        void this.updateReCaptchaToken()
    }
    /**
     * De-registers all necessary event listener.
     */
    disconnectedCallback(): void {
        super.disconnectedCallback()

        for (const callback of Object.values(this.inputEventBindings))
            callback()
    }
    /**
     * Triggered when content projected and nested dom nodes are ready to be
     * traversed. Selects all necessary dom nodes.
     * @param reason - Description why rendering is necessary.
     * @param resolveRendering - Indicates whether rendering should be resolved
     * finally. Should be set to "false" via super calls in inherited render
     * methods which do further dom manipulations afterward and resolve the
     * rendering process by their own.
     * @returns A promise resolving when rendering has finished. A promise may
     * be needed for classes inheriting from this class.
     */
    async render(reason = 'unknown', resolveRendering = true): Promise<void> {
        /*
            NOTE: Connecting triggers rendering by itself, so further render
            calls may come in while a cycle is still running. Overlapping
            cycles would reset input configurations the other one is still
            working on, so we process them one after another.
        */
        const lockName = 'render'
        await this.lock.acquire(lockName)

        try {
            await this.processRendering(reason, resolveRendering)
        } finally {
            await this.lock.release(lockName)
        }
    }
    /**
     * Performs a single render cycle. Listeners can prevent it by calling
     * "preventDefault()" on the dispatched "render" event.
     * @param reason - Description why rendering is necessary.
     * @param resolveRendering - Indicates whether rendering should be resolved
     * finally.
     * @returns A promise resolving when rendering has finished.
     */
    async processRendering(
        reason: string, resolveRendering: boolean
    ): Promise<void> {
        if (!(
            this.self.doRender &&
            this.dispatchEvent(new CustomEvent(
                'render',
                {cancelable: true, detail: {reason, scope: this.scope}}
            ))
        )) {
            await this.resolveRenderingPromiseIfSet(reason, resolveRendering)

            return
        }

        this.determineRenderScope()

        /*
            NOTE: We need a digest loop to allow the components to extend
            given model object with their defaults.
        */

        await this.digest()
        await this.configureContentProjectedElements()

        await this.waitForNestedComponentRendering()

        this.reCaptchaFallbackInput = this.hostDomNode.querySelector(
            this.resolvedConfiguration.selector.reCaptchaFallbackInput
        )
        if (this.reCaptchaFallbackInput) {
            if (this.resolvedConfiguration.showAll)
                void this.show(this.reCaptchaFallbackInput)
            else
                void this.hide(this.reCaptchaFallbackInput)

            if (this.resolvedConfiguration.debug)
                this.updateReCaptchaFallbackToken()
        }

        this.spinner = Array.from(this.hostDomNode.querySelectorAll(
            this.resolvedConfiguration.selector.spinner
        ))

        this.statusMessageBoxes = Array.from(this.hostDomNode.querySelectorAll(
            this.resolvedConfiguration.selector.statusMessageBoxes
        ))

        this.clearButtons = Array.from(this.hostDomNode.querySelectorAll(
            this.resolvedConfiguration.selector.clearButtons
        ))
        this.resetButtons = Array.from(this.hostDomNode.querySelectorAll(
            this.resolvedConfiguration.selector.resetButtons
        ))
        this.submitButtons = Array.from(this.hostDomNode.querySelectorAll(
            this.resolvedConfiguration.selector.submitButtons
        ))
        this.truncateButtons = Array.from(this.hostDomNode.querySelectorAll(
            this.resolvedConfiguration.selector.truncateButtons
        ))

        this.addSecureEventListener(
            this.hostDomNode, 'keydown', this.onKeyDown
        )
        for (const domNode of this.clearButtons)
            this.addSecureEventListener(domNode, 'click', this.onClear)
        for (const domNode of this.resetButtons)
            this.addSecureEventListener(domNode, 'click', this.onReset)
        for (const domNode of this.submitButtons)
            this.addSecureEventListener(domNode, 'click', this.onSubmit)
        for (const domNode of this.truncateButtons)
            this.addSecureEventListener(domNode, 'click', this.onTruncate)

        /*
            Show potentially grabbed messages coming from the initialization
            phase.
        */
        this.updateMessageBox()

        await this.stopBackgroundProcess(
            new CustomEvent('rendered', {detail: {reason}})
        )

        await this.initialize()

        await this.resolveRenderingPromiseIfSet(reason, resolveRendering)
    }
    // endregion
    // region handle visibility states
    /**
     * Fades out given dom node.
     * @param domNode - Node to fade.
     * @param durationInMilliseconds - Duration of animation.
     */
    async fadeOut(
        domNode: AnnotatedDomNode, durationInMilliseconds?: number
    ): Promise<void> {
        const style = domNode.style

        domNode.oldDisplay = style.display || 'initial'
        if (domNode.oldDisplay === 'none')
            delete domNode.oldDisplay

        if (!this.resolvedConfiguration.animation) {
            domNode.style.display = 'none'

            return
        }

        const oldPosition: string = domNode.style.position
        /*
            Make this element absolute at current position to potentially
            fade other elements in at overlapping position.
        */
        domNode.style.position = 'absolute'

        await fadeOut(domNode, durationInMilliseconds)

        domNode.style.display = 'none'
        domNode.style.position = oldPosition
    }
    /**
     * Fades out given dom node.
     * @param domNode - Node to fade.
     * @param durationInMilliseconds - Duration of animation.
     */
    async fadeIn(
        domNode: AnnotatedDomNode, durationInMilliseconds?: number
    ): Promise<void> {
        domNode.style.display = domNode.oldDisplay || 'block'

        if (!this.resolvedConfiguration.animation) {
            domNode.style.opacity = '1'
            return
        }

        /*
            NOTE: It is necessary to flush display changes to DOM before
            starting the transition. Otherwise, we would visually skip the
            transition.
        */
        await timeout()

        await fadeIn(domNode, durationInMilliseconds)
    }
    /**
     * Adds given dom nodes visual representation.
     * @param domNode - Node to show.
     */
    async show(domNode: AnnotatedDomNode): Promise<void> {
        await this.fadeIn(domNode)

        domNode.removeAttribute('aria-hidden')
    }
    /**
     * Removes given dom nodes visual representation.
     * @param domNode - Node to hide.
     */
    async hide(domNode: AnnotatedDomNode): Promise<void> {
        await this.fadeOut(domNode)

        domNode.setAttribute('aria-hidden', 'true')
    }
    /**
     * Shows the spinner.
     */
    showSpinner() {
        if (this.spinner.length) {
            for (const domNode of this.spinner)
                void this.show(domNode)

            void this.scrollAndFocus(this.spinner[0])
        }
    }
    /**
     * Hides the spinner.
     */
    hideSpinner() {
        for (const domNode of this.spinner)
            void this.hide(domNode)
    }
    /**
     * Updates given field (by name) visibility state.
     * @param name - Field name to update.
     * @returns A promise resolving to a boolean value indicating whether a
     * visibility change happened.
     */
    async updateInputVisibility(name: string): Promise<boolean> {
        const inputConfiguration: InputConfiguration =
            this.inputConfigurations[name]

        const oldState: boolean | undefined = inputConfiguration.shown

        inputConfiguration.shown =
            !inputConfiguration.showIf ||
            Boolean(inputConfiguration.showIf() as unknown)
        for (const domNode of this.inputConfigurations[name].domNodes)
            domNode.shown = inputConfiguration.shown

        if (inputConfiguration.shown !== oldState) {
            if (this.resolvedConfiguration.debug)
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

            if (inputConfiguration.shown || this.resolvedConfiguration.showAll)
                for (const domNode of this.inputConfigurations[name].domNodes)
                    void this.show(domNode)
            else {
                if (inputConfiguration.valuePersistence === 'resetOnHide')
                    await this.resetInput(name)

                for (const domNode of this.inputConfigurations[name].domNodes)
                    void this.hide(domNode)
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
     */
    updateAllGroups(): void {
        for (const [domNode, specification] of this.groups) {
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
                    this.updateGroupContent(domNode)

                continue
            }

            if (this.resolvedConfiguration.debug)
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

            if (domNode.shown || this.resolvedConfiguration.showAll) {
                domNode.style.opacity = '0'
                domNode.style.display = 'block'

                if (domNode.shown)
                    this.updateGroupContent(domNode)

                void this.fadeIn(domNode)
            } else
                void this.fadeOut(domNode)
        }
    }
    /**
     * Evaluate dynamic text content.
     * @param domNode - Dom node to render its content.
     */
    updateGroupContent(domNode: AnnotatedDomNode): void {
        const scope: Mapping<unknown> = this.determineTemplateEvaluationScope()

        this.evaluateDomNodeTemplate(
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
                                this.resolvedConfiguration.selector.groups
                            ) ||
                            (domNode as Element).matches(
                                this.resolvedConfiguration.selector.inputs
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
     * @param message - New message string to show.
     */
    updateMessageBox(message?: null | string): void {
        if (typeof message === 'string')
            this.message = message
        else if (message === null)
            this.message = ''

        for (const domNode of this.statusMessageBoxes)
            if (this.message) {
                domNode.style.display = 'block'
                domNode.textContent = this.message
            } else
                domNode.style.display = 'none'
    }
    // endregion
    // region helper
    /// region configuration
    /**
     * Normalizes given url configuration to support deprecated formats.
     * 1. Alias top level configuration key "model" to "inputs".
     * 2. Respect top level property configuration (not having a nested
     *    "properties" key in the input configuration).
     * 3. Alias top level input property configuration "mutable" and "writable"
     *    into properties top level inverted "disabled" configuration.
     * 4. Alias top level input property configuration "nullable" into
     *    properties top level inverted "required" configuration.
     * @param configuration - Configuration object to normalize.
     * @returns Normalized configuration.
     */
    static normalizeURLConfiguration(
        configuration: PlainObject
    ): RecursivePartial<Configuration> {
        const currentConfiguration: PlainObject = copy(configuration)

        // Consolidate aliases for "input" configuration item.
        const inputs: Mapping<RecursivePartial<InputConfiguration>> =
            currentConfiguration.inputs as
                Mapping<RecursivePartial<InputConfiguration>> | undefined ||
            {}
        if (currentConfiguration.model) {
            extend(
                true,
                inputs,
                currentConfiguration.model as
                    Mapping<RecursivePartial<InputConfiguration>>
            )

            delete currentConfiguration.model
        }

        /*
            Normalize deprecated top-level input configurations into
            "properties" configuration.
        */
        for (const input of Object.values(inputs)) {
            if (!input.properties)
                input.properties = {}

            for (const key of ['selection', 'value'] as const)
                if (Object.prototype.hasOwnProperty.call(input, key)) {
                    (input.properties as InputAnnotation)[
                        key as 'value'
                    ] = (input as InputAnnotation)[key as 'value']

                    delete (input as {
                        selection?: unknown
                        value?: unknown
                    })[key]
                }

            if (Object.prototype.hasOwnProperty.call(input, 'nullable')) {
                (input.properties as InputAnnotation).required =
                    !(input as {nullable?: boolean}).nullable

                delete (input as {nullable?: boolean}).nullable
            }

            for (const key of ['mutable', 'writable'] as const)
                if (Object.prototype.hasOwnProperty.call(input, key)) {
                    (input.properties as InputAnnotation)
                        .disabled = !(input as {
                            mutable?: boolean
                            writable?: boolean
                        })[key]

                    delete (input as {
                        mutable?: boolean
                        writable?: boolean
                    })[key]
                }
        }

        if (Object.keys(inputs).length)
            (currentConfiguration as
                unknown as
                {inputs: Mapping<RecursivePartial<InputConfiguration>>}
            ).inputs = inputs

        return currentConfiguration
    }
    /**
     * Normalizes given evaluations.
     * @param evaluations - Given evaluations to normalize.
     * @returns Normalized evaluations.
     */
    static normalizeEvaluations(
        evaluations?: GivenEvaluations | null
    ): Array<Evaluation> {
        const preEvaluations: Array<GivenNamedEvaluations> = []
        const postEvaluations: Array<GivenNamedEvaluations> = []

        let normalizedEvaluations: Array<Evaluation> = []
        if (Array.isArray(evaluations)) {
            for (const evaluation of evaluations)
                if (Array.isArray(evaluation) && evaluation.length > 1)
                    normalizedEvaluations.push([
                        evaluation[0] as string, evaluation[1] as unknown
                    ])
                else if (isObject(evaluation))
                    normalizedEvaluations = normalizedEvaluations.concat(
                        Object.entries(evaluation)
                    )
                else if (evaluations.length > 1) {
                    normalizedEvaluations = [
                        evaluations.splice(0, 2) as [string, unknown]
                    ]

                    break
                }
        } else if (
            isObject(evaluations) && Object.keys(evaluations).length > 0
        ) {
            const namedEvaluationsList = Object.values(evaluations) as
                Array<GivenNamedEvaluations | null>

            if (
                isObject(namedEvaluationsList[0]) &&
                typeof namedEvaluationsList[0].order === 'number' &&
                Object.prototype.hasOwnProperty.call(
                    namedEvaluationsList[0], 'evaluations'
                )
            )
                for (const namedEvaluations of namedEvaluationsList)
                    if (namedEvaluations && namedEvaluations.order < 0)
                        preEvaluations.push(namedEvaluations)
                    else if (namedEvaluations && namedEvaluations.order > 0)
                        postEvaluations.push(namedEvaluations)
                    else
                        normalizedEvaluations =
                            AgileForm.normalizeEvaluations(
                                namedEvaluations?.evaluations
                            )
            else
                normalizedEvaluations = Object.entries(evaluations)
        }

        normalizedEvaluations = preEvaluations
            .sort((
                first: GivenNamedEvaluations, second: GivenNamedEvaluations
            ): number => first.order - second.order)
            .map(
                (namedEvaluations: GivenNamedEvaluations): Array<Evaluation> =>
                    AgileForm.normalizeEvaluations(
                        namedEvaluations.evaluations
                    )
            )
            .flat()
            .concat(normalizedEvaluations)
            .concat(
                postEvaluations
                    .sort(
                        (
                            first: GivenNamedEvaluations,
                            second: GivenNamedEvaluations
                        ): number =>
                            first.order - second.order
                    )
                    .map((namedEvaluations: GivenNamedEvaluations): Array<
                        Evaluation
                    > =>
                        AgileForm.normalizeEvaluations(
                            namedEvaluations.evaluations
                        )
                    )
                    .flat()
            )

        return normalizedEvaluations
    }
    /**
     * Normalizes given configuration.
     * @param configuration - Configuration object to normalize.
     * @returns Normalized configuration.
     */
    static normalizeConfiguration(
        configuration: RecursivePartial<Configuration>
    ): NormalizedConfiguration {
        const currentConfiguration: RecursivePartial<Configuration> =
            copy(configuration)

        currentConfiguration.evaluations = AgileForm.normalizeEvaluations(
            currentConfiguration.evaluations as GivenEvaluations | undefined
        )

        if (!currentConfiguration.tag)
            currentConfiguration.tag = {values: []}
        if (!currentConfiguration.tag.values)
            currentConfiguration.tag.values = []
        currentConfiguration.tag.values = ([] as Array<string>).concat(
            currentConfiguration.tag.values as Array<string> | string
        )

        // NOTE: We migrate alternate tag option formats.
        if (Object.prototype.hasOwnProperty.call(
            currentConfiguration, 'tags'
        )) {
            currentConfiguration.tag.values =
                currentConfiguration.tag.values.concat((
                    currentConfiguration as unknown as {tags: Array<string>}
                ).tags)

            delete currentConfiguration.tags
        }

        return currentConfiguration as NormalizedConfiguration
    }
    /**
     * Merge a given configuration into a resolved configuration object.
     * @param configuration - Configuration to merge.
     */
    mergeConfiguration(configuration: RecursivePartial<Configuration>) {
        const normalizedConfiguration: NormalizedConfiguration =
            this.self.normalizeConfiguration(configuration)

        // Merge evaluations.
        normalizedConfiguration.evaluations =
            (this.resolvedConfiguration.evaluations as Array<Evaluation>)
                .concat(normalizedConfiguration.evaluations)

        extend(
            true,
            this.resolvedConfiguration,
            normalizedConfiguration as RecursivePartial<Configuration>
        )
    }
    /**
     * Resolve and merges configuration sources into a final object.
     */
    resolveConfiguration(): void {
        this.resolvedConfiguration = this.self.normalizeConfiguration(
            this.self.defaultConfiguration as RecursivePartial<Configuration>
        ) as Configuration

        for (const configuration of [
            this.baseConfiguration,
            this.configuration,
            this.dynamicConfiguration,
            this.additionalConfiguration
        ])
            if (configuration)
                this.mergeConfiguration(configuration)
        /*
            NOTE: We have to determine url parameter after resolving
            configuration to have the final url mask available.
        */
        this.urlConfiguration = this.getConfigurationFromURL()

        if (this.urlConfiguration)
            this.mergeConfiguration(this.urlConfiguration)

        this.resolvedConfiguration.initializeTarget =
            extend(
                true,
                copy(this.resolvedConfiguration.target as TargetConfiguration),
                this.resolvedConfiguration.initializeTarget
            )

        if (this.resolvedConfiguration.debug)
            void log.debug(
                'Got configuration:', represent(this.resolvedConfiguration)
            )
    }
    /**
     * Determines configuration by existing url parameter.
     * @returns Nothing.
     */
    getConfigurationFromURL(): null | RecursivePartial<Configuration> {
        const parameter: Array<string> | string | undefined =
            this.queryParameters[this.resolvedConfiguration.name]
        if (typeof parameter === 'string') {
            const evaluated: EvaluationResult<PlainObject> = evaluate(parameter)

            if (evaluated.error) {
                void log.warn(
                    'Error occurred during processing given url parameter',
                    `"${this.resolvedConfiguration.name}": ${evaluated.error}`
                )

                return null
            }

            if (typeof evaluated.result === 'object')
                return mask(
                    this.self.normalizeURLConfiguration(evaluated.result),
                    this.resolvedConfiguration.urlConfigurationMask
                ) as RecursivePartial<Configuration>
        }

        return null
    }
    /// endregion
    /// region apply configurations to components
    /**
     * Determines action triggering dom nodes to add event listener to.
     */
    registerActionListener(): void {
        for (const [name, action] of Object.entries(
            this.resolvedConfiguration.actions
        )) {
            action.determinedDomNodes =
                action.domNodes ? [...action.domNodes] : []
            if (action.globalSelectors)
                for (const selector of action.globalSelectors)
                    action.determinedDomNodes =
                        action.determinedDomNodes.concat(Array.from(
                            document.documentElement.querySelectorAll(selector)
                        ))
            if (action.localSelectors)
                for (const selector of action.localSelectors)
                    action.determinedDomNodes =
                        action.determinedDomNodes.concat(Array.from(
                            this.hostDomNode.querySelectorAll(selector)
                        ))
            else
                action.determinedDomNodes =
                    action.determinedDomNodes.concat(Array.from(
                        this.hostDomNode.querySelectorAll(`[action="${name}"]`)
                    ))

            action.handler = (event: Event) => {
                void (async (): Promise<void> => {
                    if (action.run) {
                        await this.startBackgroundProcess(event)
                        await action.run(event, action)
                        await this.stopBackgroundProcess(event)
                    }
                })()
            }

            for (const domNode of action.determinedDomNodes)
                this.addSecureEventListener(
                    domNode, action.event || 'click', action.handler
                )
        }
    }
    /**
     * Forwards all input specifications to their corresponding input node.
     * Observes fields for changes to apply specified inter-constraints between
     * them.
     */
    async configureContentProjectedElements(): Promise<void> {
        const lockName = 'configureContentProjectedElements'
        await this.lock.acquire(lockName)

        const missingInputs: Mapping<InputConfiguration> =
            await this.connectSpecificationWithDomNodes()

        this.registerActionListener()

        // Configure input components to hide validation states first.
        for (const {domNodes} of Object.values(this.inputConfigurations))
            for (const domNode of domNodes)
                domNode.showInitialValidationState = false

        await this.digest()

        this.preCompileConfigurationExpressions()
        this.setGroupSpecificConfigurations()

        if (Object.keys(missingInputs).length)
            /*
                NOTE: Message node may not be registered yet so do not render
                message directly.
            */
            this.message = (
                'Missing input for expected model name "' +
                `${Object.keys(missingInputs).join('", "')}".`
            )
        this.createDependencyMapping()
        this.applyInputBindings()

        await this.lock.release(lockName)
    }
    /**
     * Determine all environment variables to run expressions again. We have to
     * do this a second time to include dynamically added inputs in prototyping
     * mode.
     */
    determineInputNames() {
        this.inputNames = Object.keys(this.inputConfigurations)
            .filter((name: string): boolean => !name.includes('.'))
            .map((name: string): string => convertToValidVariableName(name))
    }
    /**
     * Finds all fields and connects them with their corresponding model
     * specification.
     * @returns An object mapping with missing but specified fields.
     */
    async connectSpecificationWithDomNodes(): Promise<Mapping<
        InputConfiguration
    >> {
        const inputCandidates: Array<AnnotatedInputDomNode> =
            Array.from(this.hostDomNode.querySelectorAll(
                this.resolvedConfiguration.selector.inputs
            ))

        const inputs: Array<AnnotatedInputDomNode> = inputCandidates.filter((
            domNode: AnnotatedDomNode
        ): boolean =>
            !inputCandidates.some((
                otherDomNode: AnnotatedInputDomNode
            ): boolean =>
                domNode !== otherDomNode && otherDomNode.contains(domNode)
            )
        )

        // If no input is specified, simply consider all provided inputs.
        const dummyMode: boolean =
            Object.keys(this.resolvedConfiguration.inputs).length === 0
        // Show all inputs in dummy mode.
        if (dummyMode)
            for (const domNode of inputs)
                void this.show(domNode)

        this.inputConfigurations = {}
        for (const [name, configuration] of Object.entries(
            this.resolvedConfiguration.inputs
        ))
            this.inputConfigurations[name] = {
                domNodes: [],
                name,
                properties: {},
                ...configuration as
                    Omit<InputConfiguration, 'domNodes' | 'name' | 'properties'>
            }

        const missingInputs: Mapping<InputConfiguration> =
            {...this.inputConfigurations}

        this.determineInputNames()
        this.initialData = {}

        let index = 0
        /*
            Match all found inputs against existing specified fields or load
            not specified input into the specification (model configuration).
        */
        for (const domNode of inputs) {
            const name: null | string =
                domNode.getAttribute('name') ??
                domNode.getAttribute('data-name')

            if (name) {
                if (Object.prototype.hasOwnProperty.call(
                    this.inputConfigurations, name
                )) {
                    /*
                        Exclusive property for retrieving dom node when a
                        single value is needed. Can be used here (for e.g., via
                        "Object.defineProperty") to control how to aggregate
                        when multiple dom nodes are available.
                    */
                    this.inputConfigurations[name].domNode = domNode
                    this.inputConfigurations[name].domNodes.push(domNode)

                    delete missingInputs[name]

                    if (
                        this.resolvedConfiguration.debug &&
                        this.inputConfigurations[name].showIfExpression
                    )
                        domNode.setAttribute(
                            'title',
                            this.inputConfigurations[name].showIfExpression
                        )
                } else if (name.includes('.'))
                    // Found input is a computable field.
                    this.inputConfigurations[name] = {
                        /*
                            NOTE: Will depend on all other available model
                            names.
                        */
                        dependsOn: null,
                        domNode,
                        domNodes: [domNode],
                        dynamicExtendExpressions: {value: name},
                        name,
                        properties: {},
                        showIfExpression: name
                    }
                else if (dummyMode)
                    // Nothing is specified: Prototyping mode.
                    this.inputConfigurations[name] = {
                        /*
                            NOTE: Will depend on all other available model
                            names.
                        */
                        dependsOn: null,
                        domNode,
                        domNodes: [domNode],
                        name,
                        properties: {}
                    }
                else {
                    /*
                        Specification exists but corresponding input couldn't
                        be found.
                    */
                    this.message =
                        `Given input "${name}" not found in current ` +
                        'configuration. Expected names are: "' +
                        `${this.inputNames.join('", "')}".`

                    continue
                }

                const configuration: InputConfiguration =
                    this.inputConfigurations[name]

                if (
                    domNode.nodeName.includes('-') &&
                    Object.prototype.hasOwnProperty.call(
                        configuration.properties, 'value'
                    )
                ) {
                    /*
                        Interpret configured values as initial values only to
                        be able to respect dom specific configurations also.
                        We will derive the initial value for each input after
                        again when each input has been configured.
                    */
                    configuration.properties.initialValue =
                        configuration.properties.value

                    delete configuration.properties.value
                }

                // Merge dom node and form model configurations.
                if (domNode.externalProperties)
                    if (
                        domNode.externalProperties
                            .model?.dynamicExtendExpressions ||
                        domNode.externalProperties.dynamicExtendExpressions
                    ) {
                        if (!configuration.dynamicExtendExpressions)
                            configuration.dynamicExtendExpressions = {}

                        extend(
                            true,
                            configuration.dynamicExtendExpressions,
                            domNode.externalProperties
                                .model?.dynamicExtendExpressions ||
                                {},
                            domNode.externalProperties
                                .dynamicExtendExpressions ||
                                {}
                        )
                    }

                if (configuration.properties.model) {
                    // Do not control "state" from the outside.
                    delete configuration.properties.model.state

                    if (domNode.externalProperties?.model)
                        // Merge dom node and form model configurations.
                        extend(
                            true,
                            configuration.properties.model,
                            domNode.externalProperties.model
                        )
                }

                /*
                    Sort known properties by known interdependencies and
                    unknown to ensure deterministic behavior.
                */
                type Key = keyof Partial<InputAnnotation>
                const sortedPropertyNames: Array<Key> =
                    (Object.keys(configuration.properties) as Array<Key>)
                        .sort((firstName: Key, secondName: Key): number => {
                            if (firstName === secondName)
                                return 0

                            const firstIndex: number =
                                this.self.knownPropertyOrdering.indexOf(
                                    firstName
                                )
                            const secondIndex: number =
                                this.self.knownPropertyOrdering.indexOf(
                                    secondName
                                )

                            if (firstIndex === -1 && secondIndex === -1)
                                return firstName < secondName ? -1 : 1

                            return firstIndex === secondIndex ?
                                0 :
                                firstIndex === -1 ?
                                    1 :
                                    firstIndex < secondIndex ?
                                        -1 :
                                        1
                        })

                // Apply all specified properties to its corresponding node.
                for (const key of sortedPropertyNames)
                    if (
                        key === 'model' ||
                        !domNode.externalProperties ||
                        !Object.prototype.hasOwnProperty.call(
                            domNode.externalProperties, key
                        )
                    ) {
                        /*
                            NOTE: Explicit input-specific model configuration
                            has higher priority than form specifications.
                        */
                        void log.debug(
                            `Apply form configuration for input "${name}"`,
                            `with property "${key}" and value`,
                            `"${represent(configuration.properties[key])}".`
                        )

                        domNode[key] =
                            configuration.properties[key] as undefined
                    } else
                        void log.debug(
                            `Form configuration for input "${name}" with`,
                            `property "${key}" and value "` +
                            represent(configuration.properties[key]) +
                            '" has been shadowed by dom nodes configuration',
                            'value',
                            `"${represent(domNode.externalProperties[key])}".`
                        )

                try {
                    /*
                        NOTE: We synchronize input configuration value with dom
                        node value property.
                    */
                    Object.defineProperty(
                        configuration,
                        'value',
                        {
                            get: (): unknown =>
                                Object.prototype.hasOwnProperty.call(
                                    configuration.domNode, 'data-value'
                                ) ?
                                    (
                                        configuration.domNode as
                                            unknown as
                                            Mapping<unknown>
                                    )['data-value'] :
                                    configuration.domNode?.value,
                            set: (value: unknown): void => {
                                const tagName: string =
                                    domNode.nodeName.toLowerCase()

                                if (Object.prototype.hasOwnProperty.call(
                                    this.self.inputValueMapping, tagName
                                ))
                                    value = this.self.inputValueMapping[
                                        tagName
                                    ](value)

                                configuration.properties.value = value

                                for (const domNode of configuration.domNodes)
                                    if (Object.prototype.hasOwnProperty.call(
                                        configuration.domNode, 'data-value'
                                    ))
                                        (domNode as
                                            unknown as
                                            Mapping<unknown>
                                        )['data-value'] = value
                                    else
                                        domNode.value = value
                            }
                        }
                    )
                } catch {
                    // Property seems to already been set.
                }

                // Ensure each input has been fully initialized itself.
                await this.digest()

                /*
                    NOTE: We have to determine the initial value again since
                    the component usually has initialized itself now. So we
                    have to respect changed default or initial value
                    configuration again.
                */
                if (
                    // Value isn't initialized or untouched.
                    (
                        [null, undefined].includes(domNode.value as null) ||
                        domNode.pristine
                    ) &&
                    // There is no initial value configured yet.
                    (
                        [null, undefined].includes(
                            domNode.initialValue as null
                        ) ||
                        [null, undefined].includes(
                            configuration.properties.default as null
                        ) ||
                        (
                            !configuration.properties.model ||
                            [null, undefined].includes(
                                configuration.properties.model.default as null
                            ) &&
                            [null, undefined].includes(
                                configuration.properties.model.value as null
                            )
                        )
                    )
                ) {
                    configuration.value =
                        configuration.properties.model?.value ??
                        configuration.properties.initialValue ??
                        domNode.initialValue ??
                        configuration.properties.default ??
                        configuration.properties.model?.default

                    await this.digest()

                    void log.debug(
                        `Derive final initial value for input "${name}" to`,
                        `"${configuration.value as string}".`
                    )
                }

                this.initialData[name] = domNode.value
            } else
                this.message =
                    `Missing attribute "name" for ${String(index)}. ` +
                    'given input.'

            index += 1
        }

        this.determineInputNames()

        /*
            Set all environment variables as dependencies of no explicit
            dependencies are listed.
        */
        for (const configuration of Object.values(this.inputConfigurations))
            if (
                Object.prototype.hasOwnProperty.call(
                    configuration, 'dependsOn'
                ) &&
                configuration.dependsOn === null
            )
                configuration.dependsOn = this.inputNames

        return missingInputs
    }
    /**
     * Whenever a component is re-configured, a digest is needed to ensure that
     * its internal state has been reflected.
     * @param numberOfCycles - Number of digest cycles to wait until resolve
     * resulting promise.
     * @returns A promise resolving when digest hast been finished.
     */
    async digest(numberOfCycles = 1): Promise<void> {
        for (let cycle = 0; cycle < numberOfCycles; cycle += 1)
            await timeout()
    }
    /**
     * Finds all groups and connects them with their corresponding compiled
     * show if indicator functions. Additionally, some description will be
     * supplied.
     */
    setGroupSpecificConfigurations(): void {
        this.groups = []

        const groups: Array<AnnotatedDomNode> = Array.from(
            this.hostDomNode.querySelectorAll(
                this.resolvedConfiguration.selector.groups
            )
        )

        const originalScopeNames: Array<string> =
            this.self.baseScopeNames.concat(
                'shownSubNodes',
                'subNodes',
                'visibility',
                this.evaluations.map(
                    (evaluation: Evaluation): string => evaluation[0]
                ),
                this.inputNames
            )

        // Determine all first-level nested groups or input nodes.
        for (const domNode of groups) {
            const candidates: Array<AnnotatedDomNode> = groups.filter((
                otherDomNode: AnnotatedDomNode
            ): boolean =>
                domNode !== otherDomNode && domNode.contains(otherDomNode)
            )

            const specification: GroupSpecification = {
                children: candidates.filter((
                    domNode: AnnotatedDomNode
                ): boolean =>
                    !candidates.some(
                        (otherDomNode: AnnotatedDomNode): boolean =>
                            otherDomNode !== domNode &&
                            otherDomNode.contains(domNode)
                    )
                ),
                showReason: null
            }

            specification.children = specification.children.concat(
                Object.values(this.inputConfigurations)
                    .map(({domNodes}): Array<AnnotatedInputDomNode> => domNodes)
                    .flat()
                    .filter((inputDomNode: AnnotatedInputDomNode): boolean =>
                        domNode.contains(inputDomNode) &&
                        !specification.children.some(
                            (domNode: AnnotatedDomNode): boolean =>
                                domNode.contains(inputDomNode)
                        )
                    )
            )

            if (
                domNode.getAttribute('show-if') ||
                domNode.getAttribute('data-show-if')
            ) {
                const code: string = ((
                    domNode.getAttribute('show-if') ||
                    domNode.getAttribute('data-show-if')
                ) as string)
                    .replace(/(#039;)|(&amp;)/g, '&')
                    .replace(/<br\/>/g, '')

                let name = 'UNKNOWN'
                if (typeof domNode.getAttribute('data-name') === 'string')
                    name = domNode.getAttribute('data-name') as string
                if (typeof domNode.getAttribute('name') === 'string')
                    name = domNode.getAttribute('name') as string

                specification.showIfExpression = code

                const {error, scopeNames, templateFunction} =
                    compile(code, {scope: originalScopeNames})

                if (error)
                    void log.error(
                        'Failed to compile "show-if" group expression',
                        `attribute "${name}": ${error}`
                    )
                else
                    specification.showIf = ((
                        shownSubNodes: Array<AnnotatedDomNode>,
                        subNodes: Array<AnnotatedDomNode>
                    ): boolean => {
                        try {
                            return Boolean(templateFunction(
                                this.actionResults,

                                this.determineStateURL,
                                this.determinedTargetURL,

                                this.getData,

                                this.initialResponse,
                                this.latestResponse,
                                this.response,

                                this.onceSubmitted,
                                this.pending,
                                this.invalid,
                                this.valid,
                                this.invalidConstraint,

                                this.queryParameters,

                                this.message,

                                this.scope,

                                ...UTILITY_SCOPE_VALUES,

                                shownSubNodes,
                                subNodes,
                                subNodes.length === 0 ||
                                shownSubNodes.length > 0,
                                ...this._evaluationResults,
                                ...this.inputNames.map((
                                    name: string
                                ): InputConfiguration =>
                                    this.inputConfigurations[name]
                                )
                            ))
                        } catch (error) {
                            void log.error(
                                `Failed to evaluate group "${name}" code`,
                                `"${code}" with bound names`,
                                `"${scopeNames.join('", "')}":`,
                                `"${represent(error)}".`
                            )
                        }

                        return false
                    }) as IndicatorFunction
            }

            this.groups.push([domNode, specification])
        }

        /*
            NOTE: We have to reverse order to update visibility states on
            bottom-up order since parents visibility states depends on nested
            ones.
        */
        this.groups.reverse()
    }
    /**
     * Generates a mapping from each field name to their corresponding
     * dependent field names.
     */
    createDependencyMapping(): void {
        this.dependencyMapping = {}

        for (const [name, configuration] of Object.entries(
            this.inputConfigurations
        )) {
            if (!Object.prototype.hasOwnProperty.call(
                this.dependencyMapping, name
            ))
                this.dependencyMapping[name] = []

            if (configuration.dependsOn)
                for (const dependentName of ([] as Array<string>).concat(
                    configuration.dependsOn
                ))
                    if (Object.prototype.hasOwnProperty.call(
                        this.dependencyMapping, dependentName
                    )) {
                        if (!this.dependencyMapping[dependentName].includes(
                            name
                        ))
                            this.dependencyMapping[dependentName].push(name)
                    } else
                        this.dependencyMapping[dependentName] = [name]
        }
    }
    /// endregion
    /// region expression compiler
    /**
     * Pre-compiles a specified given expression for a given field.
     * @param name - Field name to pre-compile their expression.
     * @param type - Indicates which expression type should be compiled.
     */
    preCompileExpressions(name: string, type = 'transformer'): void {
        const typeName = `${type}Expression` as 'transformerExpression'

        const configuration: InputConfiguration = this.inputConfigurations[name]

        if (configuration[typeName]) {
            const code = configuration[typeName]
            const {error, scopeNames, templateFunction} = compile(
                code,
                {scope: this.self.baseScopeNames.concat(
                    'self',
                    'value',
                    this.evaluations.map(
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
                        this.actionResults,

                        this.determineStateURL,
                        this.determinedTargetURL,

                        this.getData,

                        this.initialResponse,
                        this.latestResponse,
                        this.response,

                        this.onceSubmitted,
                        this.pending,
                        this.invalid,
                        this.valid,
                        this.invalidConstraint,

                        this.queryParameters,

                        this.message,

                        this.scope,

                        ...UTILITY_SCOPE_VALUES,

                        configuration,
                        value,
                        ...this._evaluationResults,
                        ...(configuration.dependsOn || [])
                            .map((name: string): InputConfiguration =>
                                this.inputConfigurations[name]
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
     * @param name - Field name to pre-compile their expression.
     */
    preCompileDynamicExtendStructure(name: string): void {
        const configuration: InputConfiguration = this.inputConfigurations[name]

        if (!configuration.dynamicExtendExpressions)
            return

        configuration.dynamicExtend = {}
        for (const [subName, expression] of Object.entries(
            configuration.dynamicExtendExpressions
        )) {
            const code: ((event: Event, scope: unknown) => unknown) | string =
                expression

            const originalScopeNames: Array<string> =
                this.self.baseScopeNames.concat(
                    'event',
                    'eventName',
                    'scope',
                    'selfName',
                    'self',
                    this.evaluations.map(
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
                    this.actionResults,

                    this.determineStateURL,
                    this.determinedTargetURL,

                    this.getData,

                    this.initialResponse,
                    this.latestResponse,
                    this.response,

                    this.onceSubmitted,
                    this.pending,
                    this.invalid,
                    this.valid,
                    this.invalidConstraint,

                    this.queryParameters,

                    this.message,

                    this.scope,

                    ...UTILITY_SCOPE_VALUES,

                    event,
                    this.determineEventName(event),
                    scope,
                    name,
                    configuration,
                    ...this._evaluationResults,
                    ...(configuration.dependsOn || [])
                        .map((name: string): InputConfiguration =>
                            this.inputConfigurations[name]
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
     */
    preCompileActions(): void {
        const originalScopeNames: Array<string> = this.self.baseScopeNames
            .concat(
                'event',
                'action',
                this.evaluations.map(
                    (evaluation: Evaluation): string => evaluation[0]
                ),
                this.inputNames
            )

        for (const [name, action] of Object.entries(
            this.resolvedConfiguration.actions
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
                        this.actionResults,

                        this.determineStateURL,
                        this.determinedTargetURL,

                        this.getData,

                        this.initialResponse,
                        this.latestResponse,
                        this.response,

                        this.onceSubmitted,
                        this.pending,
                        this.invalid,
                        this.valid,
                        this.invalidConstraint,

                        this.queryParameters,

                        this.message,

                        this.scope,

                        ...UTILITY_SCOPE_VALUES,

                        event,
                        action,

                        ...this._evaluationResults,
                        ...this.inputNames.map((
                            name: string
                        ): InputConfiguration => this.inputConfigurations[name])
                    )

                    this.actionResults[name] =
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
     */
    preCompileTargetActions(): void {
        const originalScopeNames: Array<string> = this.self.baseScopeNames
            .concat(
                this.evaluations.map(
                    (evaluation: Evaluation): string => evaluation[0]
                ),
                this.inputNames
            )

        for (const [name, action] of Object.entries(
            this.resolvedConfiguration.targetActions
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
                        this.actionResults,

                        this.determineStateURL,
                        this.determinedTargetURL,

                        this.getData,

                        this.initialResponse,
                        this.latestResponse,
                        this.response,

                        this.onceSubmitted,
                        this.pending,
                        this.invalid,
                        this.valid,
                        this.invalidConstraint,

                        this.queryParameters,

                        this.message,

                        this.scope,

                        ...UTILITY_SCOPE_VALUES,

                        ...this._evaluationResults,
                        ...this.inputNames.map((
                            name: string
                        ): InputConfiguration => this.inputConfigurations[name])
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
     */
    preCompileGenericEvaluations(): void {
        this.evaluations = []

        const names: Array<string> =
            this.evaluations.map((evaluation: Evaluation): string =>
                evaluation[0]
            )

        for (
            const evaluation of this.resolvedConfiguration.evaluations as
                Array<Evaluation>
        ) {
            const [name, code] = evaluation

            if (typeof code !== 'string') {
                this.evaluations.push([name, code])
                names.push(name)

                continue
            }

            const {error, scopeNames, templateFunction} = compile(
                code,
                {scope: this.self.baseScopeNames.concat(
                    names, this.inputNames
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

            this.evaluations.push([name, (): unknown => {
                try {
                    return templateFunction(
                        this.actionResults,

                        this.determineStateURL,
                        this.determinedTargetURL,

                        this.getData,

                        this.initialResponse,
                        this.latestResponse,
                        this.response,

                        this.onceSubmitted,
                        this.pending,
                        this.invalid,
                        this.valid,
                        this.invalidConstraint,

                        this.queryParameters,

                        this.message,

                        this.scope,

                        ...UTILITY_SCOPE_VALUES,

                        ...this._evaluationResults,
                        ...this.inputNames.map(
                            (name: string): InputConfiguration =>
                                this.inputConfigurations[name]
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
     */
    preCompileConfigurationExpressions() {
        this.preCompileGenericEvaluations()
        this.preCompileActions()
        this.preCompileTargetActions()

        for (const [name, configuration] of Object.entries(
            this.inputConfigurations
        )) {
            configuration.dependsOn =
                ([] as Array<string>).concat(configuration.dependsOn || [])

            for (const type of ['serializer', 'transformer', 'showIf'])
                this.preCompileExpressions(name, type)

            this.preCompileDynamicExtendStructure(name)
        }
    }
    /// endregion
    /// region initialize/submit/reset actions
    /**
     * Determines a simple scope for partial configuration evaluations.
     * @returns Scope.
     */
    determineConfigurationEvaluationScope(): Mapping<unknown> {
        return {
            ...UTILITY_SCOPE,
            determineStateURL: this.determineStateURL,
            queryParameters: this.queryParameters,

            ...Object.fromEntries(
                this.evaluations
                    .map((evaluation: Evaluation): string => evaluation[0])
                    .map((name: string, index: number): [string, unknown] =>
                        [name, this._evaluationResults[index]]
                    )
            ),

            ...Object.fromEntries(this.inputNames.map(
                (name: string): [string, InputConfiguration] =>
                    [name, this.inputConfigurations[name]]
            )),

            ...this.resolvedConfiguration
        }
    }
    /**
     * Determines the scope for template evaluations. It contains the form
     * state, responses, some helper functions, utility scope values,
     * evaluation results and all input configurations.
     * @returns Scope.
     */
    determineTemplateEvaluationScope(): Mapping<unknown> {
        const scope: Mapping<unknown> = {}
        const keys: Array<string> = this.self.baseScopeNames.concat(
            this.evaluations.map(
                (evaluation: Evaluation): string => evaluation[0]
            ),
            this.inputNames
        )

        const values: Array<unknown> = [
            this.actionResults,

            this.determineStateURL,
            this.determinedTargetURL,

            this.getData,

            this.initialResponse,
            this.latestResponse,
            this.response,

            this.onceSubmitted,
            this.pending,
            this.invalid,
            this.valid,
            this.invalidConstraint,

            this.queryParameters,

            this.message,

            this.scope,

            ...UTILITY_SCOPE_VALUES,

            ...this._evaluationResults,
            ...this.inputNames.map((name: string): InputConfiguration =>
                this.inputConfigurations[name]
            )
        ]

        for (let index = 0; index < keys.length; index += 1)
            scope[keys[index]] = values[index]

        return scope
    }
    /**
     * Can be triggered vie provided action condition. Can for example retrieve
     * initial user-specific state depending on remote response.
     * @returns Promise resolving to nothing when initial request has been
     * done.
     */
    async initialize(): Promise<void> {
        this.triggerEvent(
            'initialize',
            {reference: this.resolvedConfiguration.initializeTarget}
        )

        if (this.resolvedConfiguration.initializeTarget.url) {
            /*
                NOTE: We have to start background process (run evaluations)
                before rendering initial target to have corresponding
                environment available.
            */
            const detail: {target: null | TargetConfiguration} = {target: null}

            const event: Event = new CustomEvent('initialize', {detail})

            await this.startBackgroundProcess(event)

            const evaluationOptions =
                {scope: this.determineConfigurationEvaluationScope()}
            detail.target = await evaluateAsyncDynamicData(
                evaluateDynamicData(
                    copy(this.resolvedConfiguration.initializeTarget),
                    evaluationOptions
                ),
                evaluationOptions
            )

            if (detail.target.url) {
                this.initialResponse =
                    this.latestResponse =
                    await this.doRequest(detail.target)

                if (!this.initialResponse) {
                    await this.stopBackgroundProcess(event)

                    return
                }

                if (Object.prototype.hasOwnProperty.call(
                    this.resolvedConfiguration.targetActions, 'initialize'
                )) {
                    this.runEvaluations()

                    const target: null | string = this.resolveTargetAction(
                        this.resolvedConfiguration.targetActions.initialize,
                        'initialize'
                    )

                    if (typeof target === 'string') {
                        location.href = target

                        this.triggerEvent(
                            'initialized', {target: detail.target}
                        )

                        return
                    }
                }
            }

            if (this.pending)
                await this.stopBackgroundProcess(event)

            this.triggerEvent('initialized', {target: detail.target})
        }
    }
    /**
     * Resolve target action.
     * @param action - Action to resolve.
     * @param name - Action description.
     * @returns A target action url result or undefined.
     */
    resolveTargetAction(action: TargetAction, name: string): null | string {
        if (!action.indicator)
            return null

        const actionResult: unknown = action.indicator()
        if (!actionResult)
            return null

        void log.debug(
            `Action "${name}" matched` +
            (
                typeof actionResult === 'boolean' ?
                    '' :
                    ` (with result "${actionResult as string}")`
            ) +
            '.'
        )

        let target: string = action.target
        target = (target && typeof target === 'string') ? target.trim() : ''

        if (typeof actionResult === 'string')
            if (/^([a-z]+:)?\/\/.+$/.test(actionResult))
                target = actionResult
            else if (
                target === '' || target.endsWith('?') || target.endsWith('&')
            )
                target += actionResult
            else
                target += `${target.includes('?') ? '&' : '?'}${actionResult}`

        return target
    }
    //// region event handler
    /**
     * Sets all given input fields to their corresponding default values.
     * @param event - Triggered event object.
     */
    onClear = (event: MouseEvent) => {
        void this.doReset(event, true)
    }
    /**
     * Callback triggered when any keyboard events occur.
     * Enter key down events in input fields trigger a form submitted.
     * @param event - Keyboard event object.
     */
    onKeyDown = (event: KeyboardEvent) => {
        if (
            KEYBOARD_CODES.ENTER === event.code &&
            (event.target as HTMLElement | null)?.closest
        ) {
            const inputTarget: HTMLElement | null =
                (event.target as HTMLElement).closest(
                    this.resolvedConfiguration.selector.inputs
                )
            if (inputTarget && this.hostDomNode.contains(inputTarget))
                this.onSubmit(event)
        }
    }
    /**
     * Sets all given input fields to their corresponding initial values.
     * @param event - Triggered event object.
     */
    onReset = (event: MouseEvent) => {
        void this.doReset(event, false)
    }
    /**
     * Triggers form submit.
     * @param event - Triggered event object.
     */
    onSubmit = (event: KeyboardEvent | MouseEvent) => {
        void this.doSubmit(event)
    }
    /**
     * Clears all given input fields.
     * @param event - Triggered event object.
     */
    onTruncate = (event: MouseEvent) => {
        void this.doReset(event)
    }
    //// endregion
    /**
     * Sets all given input fields to their initial value.
     * @param event - Triggered event object.
     * @param useDefault - Indicates to use default value while resetting.
     * @returns A promise resolving to nothing.
     */
    doReset = async (
        event: MouseEvent, useDefault: boolean | null = null
    ): Promise<void> => {
        event.preventDefault()
        event.stopPropagation()

        for (const name of Object.keys(this.inputConfigurations))
            try {
                await this.resetInput(name, useDefault)
            } catch (error) {
                void log.warn(
                    `Failed to reset input "${name}":`, represent(error)
                )
            }
    }
    /**
     * Sets given input field their initial value.
     * @param name - Name of the field to clear.
     * @param useDefault - Indicates to use default value while resetting.
     * @returns A promise resolving to a boolean indicating whether provided
     * field name exists.
     */
    async resetInput(
        name: string, useDefault: boolean | null = false
    ): Promise<boolean> {
        if (Object.prototype.hasOwnProperty.call(
            this.inputConfigurations, name
        )) {
            const configuration: InputConfiguration =
                this.inputConfigurations[name]

            if (
                useDefault === false &&
                Object.prototype.hasOwnProperty.call(this.initialData, name)
            )
                for (const domNode of configuration.domNodes)
                    domNode.value = copy(this.initialData[name])
            else if (
                useDefault &&
                Object.prototype.hasOwnProperty.call(
                    configuration.properties, 'default'
                )
            )
                for (const domNode of configuration.domNodes)
                    domNode.value = copy(configuration.properties.default)
            else
                for (const domNode of configuration.domNodes)
                    domNode.value = null

            await this.digest()

            return true
        }

        return false
    }
    /// endregion
    /**
     * Calculates current document relative offset of given dom node's
     * position.
     * @param domNode - Target node to calculate from.
     * @returns Calculated values.
     */
    getOffset(domNode: AnnotatedDomNode): Offset {
        const documentNode: HTMLElement = document.documentElement
        const box: ReturnType<HTMLElement['getBoundingClientRect']> =
            domNode.getBoundingClientRect()

        return {
            left: box.left + window.scrollX - documentNode.clientLeft,
            top: box.top + window.scrollY - documentNode.clientTop
        }
    }
    /**
     * Scrolls to the given element and focuses it. Focusing happens once the
     * target position is reached, scrolling ends (for example, when it was
     * interrupted) or a timeout expires, whichever comes first.
     * @param targetDomNode - Dom node to scroll to.
     * @param smooth - Indicates whether to animate scrolling.
     * @returns A promise resolving when focusing has finished.
     */
    scrollAndFocus(
        targetDomNode: AnnotatedDomNode, smooth = true
    ): Promise<void> {
        return new Promise<void>((resolve: () => void): void => {
            const offset: Offset = this.getOffset(targetDomNode)
            /*
                NOTE: The browser can't scroll beyond the document's end, so
                an unclamped position may never be reached.
            */
            const maximumScrollPosition: number = Math.max(
                0,
                document.documentElement.scrollHeight - window.innerHeight
            )
            const newScrollPosition: number = Math.min(
                maximumScrollPosition,
                Math.max(
                    0, offset.top - this.resolvedConfiguration.offsetInPixel
                )
            )

            let finished = false
            const removeListener: Array<() => void> = []
            let timer: null | ReturnType<typeof setTimeout> = null

            /**
             * Finishes scrolling once by removing all registered listeners,
             * clearing the timeout, focusing the target dom node and resolving
             * the promise.
             */
            const finish = () => {
                if (finished)
                    return

                finished = true

                for (const remove of removeListener)
                    remove()
                if (timer !== null)
                    clearTimeout(timer)

                if (typeof targetDomNode.focus === 'function')
                    targetDomNode.focus()

                resolve()
            }
            /**
             * Determines whether the target scroll position has been reached.
             * @returns Indicator.
             */
            const isReached = (): boolean =>
                Math.abs(window.scrollY - newScrollPosition) < 1

            if (isReached()) {
                finish()

                return
            }

            if (!smooth) {
                window.scrollTo(0, newScrollPosition)
                finish()

                return
            }

            removeListener.push(
                this.addSecureEventListener(window, 'scroll', () => {
                    if (isReached())
                        finish()
                }),
                this.addSecureEventListener(
                    window, 'scrollend' as 'scroll', finish
                )
            )
            timer = setTimeout(
                finish, this.self.scrollAndFocusTimeoutInMilliseconds
            )

            window.scrollTo({behavior: 'smooth', top: newScrollPosition})
        })
    }
    /// region form submission
    /**
     * Sets all hidden non-persistent input fields to their initial value.
     * @returns A promise resolving to nothing.
     */
    async resetAllHiddenNonPersistentInputs(): Promise<void> {
        for (const [name, configuration] of Object.entries(
            this.inputConfigurations
        ))
            if (
                !configuration.shown &&
                configuration.valuePersistence !== 'persistent'
            )
                await this.resetInput(name)
    }
    /**
     * Retrieves current raw data from given input fields and retrieves invalid
     * fields.
     * @returns An object containing raw data and a list of invalid input
     * fields.
     */
    getData = (): ResponseResult => {
        const data: Mapping<unknown> = {}
        const invalidInputNames: Array<string> = []

        for (const [name, configuration] of Object.entries(
            this.inputConfigurations
        ))
            if (!name.includes('.')) {
                const value: unknown =
                    configuration.transformer ?
                        configuration.transformer(configuration.value) :
                        configuration.value

                if (configuration.shown && configuration.domNode?.invalid)
                    invalidInputNames.push(name)

                if (name && ![null, undefined].includes(value as null))
                    if (
                        typeof value === 'object' &&
                        Object.prototype.hasOwnProperty.call(
                            configuration, 'dataMapping'
                        )
                    ) {
                        const scope: Mapping<unknown> = {
                            ...value,
                            data,
                            inputConfigurations: this.inputConfigurations,
                            name,
                            item: value
                        }

                        if (typeof configuration.dataMapping === 'string') {
                            const evaluated: EvaluationResult = evaluate(
                                configuration.dataMapping, {scope}
                            )

                            if (evaluated.error)
                                throw new Error(evaluated.error)

                            data[name] = evaluated.result
                        } else
                            for (const [subName, expression] of Object.entries(
                                configuration.dataMapping as Mapping
                            )) {
                                const evaluated: EvaluationResult =
                                    evaluate(expression, {scope})

                                if (evaluated.error)
                                    throw new Error(evaluated.error)

                                data[subName] = evaluated.result
                            }
                    } else if (Array.isArray(value))
                        if (value.every((item: unknown): boolean =>
                            isObject(item) &&
                            Object.prototype.hasOwnProperty.call(item, 'value')
                        ))
                            data[name] =
                                value.map((item: {value: unknown}): unknown =>
                                    item.value
                                )
                        else
                            data[name] = value
                    else
                        data[name] = value
            }

        return {data, invalidInputNames}
    }
    /**
     * Sets a global validation message and scrolls to the first invalid field.
     * @param _data - Data given by the form.
     * @param invalidInputNames - All currently invalid fields names.
     */
    handleInvalidSubmittedInput(
        _data: Mapping<unknown>, invalidInputNames: Array<string>
    ) {
        this.updateMessageBox(
            'The following inputs are invalid "' +
            `${invalidInputNames.join('", "')}".`
        )

        const invalidInputs: Array<AnnotatedInputDomNode> = Array.from(
            this.hostDomNode.querySelectorAll(
                `[name="${invalidInputNames.join('"], [name="')}"]`
            )
        )

        if (invalidInputs.length)
            void this.scrollAndFocus(invalidInputs[0])
    }
    /**
     * Handle valid sent data and redirects to the corresponding specified
     * target page.
     * @param data - Data given by the form.
     * @param newWindow - Indicates whether action targets should be opened in
     * a new window.
     * @returns Redirection target.
     */
    handleValidSentData(data: Mapping<unknown>, newWindow = false): string {
        this.triggerEvent(
            'submitSuccessful',
            {reference: {request: data, response: this.response?.data}}
        )

        let fallbackTarget = ''

        this.runEvaluations()

        for (const [name, action] of Object.entries(
            this.resolvedConfiguration.targetActions
        ))
            if (name !== 'initialize')
                if (action.code === 'fallback')
                    fallbackTarget = action.target.trim()
                else {
                    const target: null | string =
                        this.resolveTargetAction(action, name)

                    if (typeof target === 'string') {
                        if (newWindow)
                            window.open(target)
                        else
                            location.href = target

                        return target
                    }
                }

        if (fallbackTarget) {
            location.href = fallbackTarget

            return fallbackTarget
        }

        return ''
    }
    /**
     * Handles invalid sent data by setting a message and tracking resulting
     * events.
     * @param response - Servers response.
     * @param rawData - Data given by the form.
     */
    handleUnsuccessfulSentRequest(
        response: FormResponse, rawData: null | PlainObject
    ): void {
        if (response.status === 406)
            // NOTE: We have an invalid e-mail address.
            this.triggerEvent(
                'serverEMailAddressInvalid',
                {reference: {request: rawData, response: response.data}}
            )
        else if ([401, 403].includes(response.status))
            // NOTE: We have an unauthenticated request.
            this.triggerEvent(
                'serverAuthenticationInvalid',
                {reference: {request: rawData, response: response.data}}
            )
        else if (response.status === 420) {
            if (this.updateReCaptchaFallbackToken())
                void this.scrollAndFocus(
                    this.reCaptchaFallbackInput as AnnotatedDomNode
                )

            if (this.reCaptchaFallbackRendered)
                // NOTE: We had an unsuccessful re-captcha challenge.
                this.triggerEvent(
                    'reCaptchaFallbackCheckFailed',
                    {reference: {request: rawData, response: response.data}}
                )
            else
                this.triggerEvent(
                    'reCaptchaCheckFailed',
                    {reference: {request: rawData, response: response.data}}
                )
        } else if (response.status === 428)
            // NOTE: We have sent an outdated form.
            this.triggerEvent(
                'serverFormOutdated',
                {reference: {request: rawData, response: response.data}}
            )
        else
            // NOTE: Unexpected server error.
            this.triggerEvent(
                'serverUnexpected',
                {reference: {
                    request: rawData,
                    response: response.data || null
                }}
            )
    }
    /**
     * Sends a request to provided target configuration and triggers different
     * response-dependent events.
     * @param target - Configuration how to request.
     * @param rawData - Initial data to send, needed for tracking additional
     * information for triggered request.
     * @returns A promise wrapping the response.
     */
    async doRequest(
        target: TargetConfiguration, rawData: null | PlainObject = null
    ): Promise<null | FormResponse> {
        // region convert header configuration to header object
        if (Headers as unknown && target.options?.headers) {
            const headers: Headers = new Headers()
            if (!(target.options.headers instanceof Headers))
                for (const [name, header] of Object.entries(
                    target.options.headers as Mapping
                ))
                    if (
                        ['boolean', 'number', 'string'].includes(
                            typeof header
                        ) &&
                        (typeof header !== 'string' || header.trim())
                    )
                        headers.set(name, header)

            target.options.headers = headers
        }
        // endregion

        if (target.options?.body && typeof target.options.body !== 'string')
            target.options.body = JSON.stringify(target.options.body)

        let response: FormResponse

        void this.updateReCaptchaToken()

        try {
            response = await fetch(target.url, target.options || {}) as
                unknown as
                FormResponse
        } catch (error) {
            const statusText: string = represent(error)

            void log.warn(`Could not request "${target.url}" "${statusText}".`)

            response = {
                ...target.options,
                data: {},
                headers: new Headers(),
                ok: false,
                redirected: false,
                status: 0,
                statusText,
                url: target.url
            } as
                unknown as
                FormResponse
        }

        try {
            let responseString: string = await (response).text()
            if (responseString.startsWith(
                this.resolvedConfiguration.securityResponsePrefix
            ))
                responseString = responseString.substring(
                    this.resolvedConfiguration.securityResponsePrefix.length
                )

            response.data = JSON.parse(responseString) as PlainObject
            response.data = evaluateSelector(
                this.resolvedConfiguration.responseDataWrapperSelector.path,
                response.data,
                {
                    skipMissingLevel:
                        this.resolvedConfiguration
                            .responseDataWrapperSelector
                            .skipMissingLevel
                }
            )
        } catch (error) {
            void log.warn(
                `Given response could not be interpret as json`,
                `"${represent(error)}".`
            )
        }

        if (response.ok && response.data) {
            if (
                response.data.result &&
                [401, 403, 407].includes(response.status)
            )
                // NOTE: We have an unauthenticated request.
                this.triggerEvent(
                    'serverAuthenticationInvalid',
                    {reference: {
                        request: rawData,
                        response: response.data
                    }}
                )

            return response
        }

        this.handleUnsuccessfulSentRequest(response, rawData)

        return null
    }
    /**
     * Send given data to server und interpret response.
     * @param event - Triggering event object.
     * @param data - Valid data given by the form.
     * @param newWindow - Indicates whether action targets should be opened in
     * a new window.
     * @returns Promise holding nothing.
     */
    async handleValidSubmittedInput(
        event: Event, data: Mapping<unknown>, newWindow = false
    ): Promise<void> {
        this.triggerEvent('validSubmit', {reference: data})
        // region prepare request
        this.runEvaluations()

        this.resolvedConfiguration.data = data
        this.resolvedConfiguration.targetData = this.mapTargetNames(data)

        const evaluationOptions =
            {scope: this.determineConfigurationEvaluationScope()}
        const target: null | TargetConfiguration =
            await evaluateAsyncDynamicData(
                evaluateDynamicData(
                    copy(this.resolvedConfiguration.target), evaluationOptions
                ),
                evaluationOptions
            )
        // endregion
        if (target.url) {
            this.determinedTargetURL = target.url

            this.latestResponse = this.response = null

            await this.startBackgroundProcess(event)

            // region trigger request
            this.latestResponse =
                this.response =
                await this.doRequest(target, data as PlainObject)
            if (this.response && this.response.ok && this.response.data)
                /*
                    NOTE: When redirecting to new page on the current active
                    window we can ignore HTML representation updates.
                */
                if (this.handleValidSentData(data, newWindow) && !newWindow)
                    /*
                        NOTE: We do not want to show something if a redirection
                        happens in current browser instance.
                    */
                    return
            // endregion
        } else {
            this.determinedTargetURL = null

            await this.startBackgroundProcess(event)

            if (this.resolvedConfiguration.debug)
                void log.debug('Retrieved data:', represent(data))
        }

        await this.stopBackgroundProcess(event)
    }
    /**
     * Maps given field names to endpoint's expected ones.
     * @param data - To transform.
     * @returns Resulting transformed data.
     */
    mapTargetNames(data: Mapping<unknown>): Mapping<unknown> {
        const result: Mapping<unknown> = {}

        for (const [name, value] of Object.entries(data))
            if (
                Object.prototype.hasOwnProperty.call(
                    this.inputConfigurations, name
                ) &&
                Object.prototype.hasOwnProperty.call(
                    this.inputConfigurations[name], 'target'
                )
            ) {
                if (
                    typeof this.inputConfigurations[name].target ===
                        'string' &&
                    (this.inputConfigurations[name].target).length
                )
                    result[this.inputConfigurations[name].target] =
                        value
            } else
                result[name] = value

        return result
    }
    /**
     * Check the validation state of all content-projected inputs, represents
     * overall validation state, and sends data to the configured target.
     * @param event - Triggered event object.
     */
    doSubmit = async (event: KeyboardEvent | MouseEvent): Promise<void> => {
        try {
            event.preventDefault()
            event.stopPropagation()

            if (this.submitted || this.pending)
                return

            this.invalid = true
            this.invalidConstraint = null
            this.valid = !this.invalid

            const target: EventTarget | null = this.submitButtons.length ?
                this.submitButtons[0] :
                event.target
            const newWindow: boolean = target ?
                (target as HTMLElement).getAttribute('target') === '_blank' :
                false

            this.setAttribute('submitted', '')
            if (this.reCaptchaFallbackRendered)
                this.setAttribute('re-captcha-fallback-rendered', '')

            this.runEvaluations()

            await this.resetAllHiddenNonPersistentInputs()

            const {data, invalidInputNames} = this.getData()

            if (invalidInputNames.length) {
                // Trigger input components to present their validation state.
                for (const {domNodes} of Object.values(
                    this.inputConfigurations
                ))
                    for (const domNode of domNodes)
                        domNode.showInitialValidationState = true
                this.handleInvalidSubmittedInput(data, invalidInputNames)
            } else if (
                this.reCaptchaFallbackRendered &&
                this.reCaptchaFallbackInput?.hasAttribute('invalid')
            ) {
                this.updateMessageBox('Please do the re-captcha challenge.')

                void this.scrollAndFocus(this.reCaptchaFallbackInput)
            } else {
                this.resolvedConfiguration.reCaptcha.token =
                    (await this.reCaptchaPromise) || ''

                this.onceSubmitted = this.submitted = true

                this.invalid = false
                this.valid = !this.invalid

                const fieldValues: Array<InputConfiguration> =
                    this.inputNames.map((name: string): InputConfiguration =>
                        this.inputConfigurations[name]
                    )
                const values: Array<unknown> = [
                    this.actionResults,

                    this.determineStateURL,
                    this.determinedTargetURL,

                    this.getData,

                    this.initialResponse,
                    this.latestResponse,
                    this.response,

                    this.onceSubmitted,
                    this.pending,
                    this.invalid,
                    this.valid,
                    this.invalidConstraint,

                    this.queryParameters,

                    this.message,

                    this.scope,

                    ...UTILITY_SCOPE_VALUES,

                    ...fieldValues
                ]
                const scope: Mapping<unknown> = this.self.baseScopeNames
                    .concat(this.inputNames)
                    .reduce(
                        (
                            scope: Mapping<unknown>,
                            name: string,
                            index: number
                        ): Mapping<unknown> => {
                            scope[name] = values[index]
                            return scope
                        },
                        {}
                    )

                for (
                    const constraint of this.resolvedConfiguration.constraints
                ) {
                    const evaluatedConstraint: EvaluationResult =
                        evaluate(constraint.evaluation, {scope})
                    if (evaluatedConstraint.error)
                        throw new Error(evaluatedConstraint.error)
                    if (!evaluatedConstraint.result) {
                        this.updateMessageBox(constraint.description)

                        this.invalid = true
                        this.invalidConstraint = constraint
                        this.valid = !this.invalid

                        break
                    }
                }

                if (this.valid) {
                    this.updateMessageBox(null)

                    await this.handleValidSubmittedInput(
                        event, data, newWindow
                    )
                } else
                    this.triggerEvent(
                        'invalidSubmit', {reference: {data, invalidInputNames}}
                    )

                this.submitted = false
            }
        } catch (error) {
            void log.warn(`Submitting failed: ${represent(error)}`)
        }
    }
    /// endregion
    /// region inter-component interaction
    /**
     * Add all necessary field event listeners to trigger necessary checks and
     * start a dependent field change cascade.
     */
    applyInputBindings(): void {
        const scope: Mapping<unknown> = this.determineTemplateEvaluationScope()
        scope.name = 'UNKNOWN_NAME'

        for (const [name, configuration] of Object.entries(
            this.inputConfigurations
        )) {
            scope.name = name

            for (const domNode of configuration.domNodes)
                this.applyBindings(domNode, scope)

            if (!Object.prototype.hasOwnProperty.call(
                this.inputEventBindings, name
            )) {
                let eventName =
                    this.resolvedConfiguration.changedEventNameMapping.default
                if (
                    Object.prototype.hasOwnProperty.call(
                        configuration, 'changedEventName'
                    ) &&
                    typeof configuration.changedEventName === 'string'
                )
                    eventName = configuration.changedEventName
                else
                    for (const [
                        selector, eventNameCandidate
                    ] of Object.entries(
                            this.resolvedConfiguration.changedEventNameMapping
                        ))
                        for (const domNode of configuration.domNodes)
                            if (domNode.matches(selector)) {
                                eventName = eventNameCandidate
                                break
                            }

                const handler = debounce(
                    (async (event: Event): Promise<void> => {
                        await this.digest()

                        let lock: Lock | null = null

                        // NOTE: We update input dom node if it has changed.
                        if (event.target)
                            /*
                                NOTE: We have to check that we do not grab an
                                internal input node if there is already a
                                wrapping one registered.
                            */
                            if (!this.inputConfigurations[name].domNode) {
                                this.inputConfigurations[name].domNode =
                                    event.target as AnnotatedInputDomNode
                                this.inputConfigurations[name].domNodes.push(
                                    event.target as AnnotatedInputDomNode
                                )
                            } else if (!Object.values(this.inputConfigurations)
                                .map((
                                    {domNodes}
                                ): Array<AnnotatedInputDomNode> => domNodes)
                                .flat()
                                .some((
                                    inputDomNode: AnnotatedInputDomNode
                                ): boolean =>
                                    inputDomNode.contains(
                                        event.target as AnnotatedInputDomNode
                                    )
                                )
                            )
                                this.inputConfigurations[name].domNode =
                                    event.target as AnnotatedInputDomNode

                        this.runEvaluations()

                        if (this.dependencyMapping[name].length) {
                            lock = new Lock()

                            await lock.acquire('digest')
                            await this.updateInputDependencies(name, event)
                        }

                        this.updateAllGroups()

                        if (lock && this.dependencyMapping[name].length)
                            await lock.release('digest')
                    }) as UnknownFunction,
                    400
                ) as EventListener

                for (const domNode of this.inputConfigurations[name].domNodes)
                    this.addSecureEventListener(domNode, eventName, handler)

                this.inputEventBindings[name] = () => {
                    for (
                        const domNode of
                        this.inputConfigurations[name].domNodes
                    )
                        domNode.removeEventListener(eventName, handler)

                    delete this.inputEventBindings[name]
                }
            }
        }
    }
    /**
     * Updates all fields.
     * @param event - Triggering event object.
     * @returns Promise holding nothing.
     */
    async updateAllInputs(event: Event): Promise<void> {
        for (const name of Object.keys(this.inputConfigurations))
            await this.updateInput(name, event)
    }
    /**
     * Updates the given input (by name) dynamic expression and its visibility
     * state.
     * @param name - Field name to update.
     * @param event - Triggering event object.
     * @param cascade - State of the update cascade this update belongs to.
     * @returns A Promise resolving to a boolean indicator whether a state
     * changed happened or not.
     */
    async updateInput(
        name: string,
        event: Event,
        cascade: InputUpdateCascade = {
            lastChangedNames: [], numberOfChanges: 0, stopped: false
        }
    ): Promise<boolean> {
        if (cascade.stopped)
            return false

        this.runEvaluations()

        const configuration: InputConfiguration =
            this.inputConfigurations[name]
        // We have to check for real state changes to avoid endless loops.
        let changed = false
        if (Object.prototype.hasOwnProperty.call(
            configuration, 'dynamicExtend'
        ))
            for (const [selector, evaluator] of Object.entries(
                configuration.dynamicExtend as
                    Mapping<(event: Event) => unknown>
            )) {
                let invert = false
                let mappedSelector: string = selector
                if (Object.prototype.hasOwnProperty.call(
                    this.self.specificationToPropertyMapping, selector
                )) {
                    invert = Boolean(
                        this.self.specificationToPropertyMapping[selector]
                            .invert
                    )
                    mappedSelector =
                        this.self.specificationToPropertyMapping[selector].name
                }

                const index: number = mappedSelector.lastIndexOf('.')

                const path: Array<string> | string =
                    index > 0 ? mappedSelector.substring(0, index) : []
                const key: string = index > 0 ?
                    mappedSelector.substring(index + 1) :
                    mappedSelector

                const target: Mapping<unknown> = evaluateSelector(
                    path, configuration.properties, {skipMissingLevel: true}
                )

                const oldValue: unknown = target[key]
                let newValue: unknown = evaluator(event)

                if (invert)
                    newValue = !newValue

                if (oldValue !== newValue) {
                    changed = true

                    if (mappedSelector !== 'value')
                        target[key] = newValue

                    void log.debug(
                        `Change "${selector}" on "${name}" from`,
                        `"${oldValue as string}" to "${newValue as string}".`
                    )

                    evaluateSelector<
                        Mapping<unknown>, Partial<InputAnnotation>
                    >(
                        path,
                        configuration.properties,
                        {skipMissingLevel: true}
                    )[key] = newValue
                    for (const domNode of configuration.domNodes)
                        evaluateSelector<
                            Mapping<unknown>, AnnotatedInputDomNode
                        >(path, domNode, {skipMissingLevel: true})[key] =
                            newValue

                    await this.digest()
                }
            }

        if ((await this.updateInputVisibility(name)) || changed) {
            /*
                NOTE: Dependent inputs are updated until nothing changes
                anymore. Expressions which keep changing each other would
                never settle, so we stop the whole cascade at some point.
            */
            cascade.numberOfChanges += 1
            cascade.lastChangedNames = cascade.lastChangedNames
                .concat(name)
                .slice(-10)

            if (
                cascade.numberOfChanges >
                this.self.maximumNumberOfInputChangesPerUpdate
            ) {
                cascade.stopped = true

                void log.error(
                    'Stopped updating inputs triggered by event',
                    `"${this.determineEventName(event)}" after`,
                    `${String(cascade.numberOfChanges - 1)} changes since`,
                    'dependent inputs keep changing each other. Last changed',
                    `inputs: "${cascade.lastChangedNames.join('", "')}".`
                )

                return changed
            }

            await this.triggerModelUpdate(name)

            await this.updateInputDependencies(name, event, cascade)
        }

        return changed
    }
    /**
     * Updates all related fields for the given field name.
     * @param name - Field to check their dependent fields.
     * @param event - Triggering event.
     * @param cascade - State of the update cascade this update belongs to.
     * @returns Promise holding nothing.
     */
    async updateInputDependencies(
        name: string,
        event: Event,
        cascade: InputUpdateCascade = {
            lastChangedNames: [], numberOfChanges: 0, stopped: false
        }
    ): Promise<void> {
        for (const dependentName of this.dependencyMapping[name])
            await this.updateInput(dependentName, event, cascade)
    }
    /**
     * Trigger inputs internal change detection.
     * @param name - Field name to update their model.
     * @returns A promise resolving to nothing.
     */
    async triggerModelUpdate(name: string): Promise<void> {
        if (Object.prototype.hasOwnProperty.call(
            this.inputConfigurations, name
        ))
            for (const domNode of this.inputConfigurations[name].domNodes) {
                if (typeof domNode.changeTrigger === 'function') {
                    const result: unknown =
                        (domNode.changeTrigger as () => Promise<void> | void)()

                    if ('then' in (result as Promise<unknown>))
                        await result
                } else if (Object.prototype.hasOwnProperty.call(
                    domNode, 'changeTrigger'
                )) {
                    domNode.changeTrigger = !domNode.changeTrigger

                    await this.digest()
                }
            }
        else
            void log.warn(
                `Input node (to update corresponding model) for "${name}"`,
                'not found.'
            )
    }
    /// endregion
    /// region utility
    /**
     * Derives event name from a given event.
     * @param event - Event to derive name from.
     * @returns Derived name.
     */
    determineEventName(
        event: Event & {detail?: {
            parameter?: Array<{type?: string}>
            type?: string
        }}
    ): string {
        if (event.detail) {
            if (
                Array.isArray(event.detail.parameter) &&
                event.detail.parameter.length
            ) {
                if (
                    event.detail.parameter.length > 1 &&
                    event.detail.parameter[1] &&
                    typeof event.detail.parameter[1].type === 'string'
                )
                    return event.detail.parameter[1].type

                if (
                    event.detail.parameter[0] &&
                    typeof event.detail.parameter[0].type === 'string'
                )
                    return event.detail.parameter[0].type
            }

            if (typeof event.detail.type === 'string')
                return event.detail.type
        }

        return typeof event.type === 'string' ? event.type : 'unknown'
    }
    /**
     * Evaluate all generic expression results.
     */
    runEvaluations() {
        this._evaluationResults = []

        for (const evaluation of this.evaluations)
            this._evaluationResults.push(
                isFunction(evaluation[1]) ?
                    evaluation[1]() :
                    evaluation[1]
            )
    }
    /**
     * Indicates a background-running process. Sets "pending" property and
     * triggers a loading spinner.
     * @param event - Triggering event object.
     * @returns A Promise resolving when all items render updates has been
     * done.
     */
    async startBackgroundProcess(event: Event): Promise<void> {
        this.showSpinner()

        this.pending = true

        this.runEvaluations()

        await this.updateAllInputs(event)

        this.updateAllGroups()
    }
    /**
     * Stops indicating a background-running process. Sets "pending" property
     * and stop showing a loading spinner.
     * @param event - Triggering event object.
     * @returns A Promise resolving when all items render updates has been
     * done.
     */
    async stopBackgroundProcess(event: Event): Promise<void> {
        this.pending = false

        this.runEvaluations()

        await this.updateAllInputs(event)

        this.updateAllGroups()

        this.hideSpinner()
    }
    /**
     * Determines whether the current value state can be derived by a given
     * configuration or has to be saved.
     * @param name - Model name to derive from.
     * @returns A boolean indicating the neediness.
     */
    isDeterminedStateValueNeeded(name: string): boolean {
        const domNode: AnnotatedInputDomNode | undefined =
            this.inputConfigurations[name].domNode

        return !(
            // NOTE: Value is not dependent on any interactive item.
            !domNode ||
            // NOTE: Initial value is same as current value.
            domNode.initialValue &&
            domNode.initialValue === this.inputConfigurations[name].value ||
            // NOTE: Default value is same as current value.
            domNode.initialValue === undefined &&
            this.inputConfigurations[name].value === domNode.default ||
            /*
                NOTE: If only a boolean value, we do not have to save an
                explicit or implicit default.
            */
            (
                domNode.default === false &&
                this.inputConfigurations[name].value === false ||
                [null, undefined].includes(domNode.default as null) &&
                [null, undefined].includes(
                    this.inputConfigurations[name].value as null
                )
            ) &&
            domNode.type === 'boolean' &&
            /*
                NOTE: If only one possible state exists, we do not have to save
                that state.
            */
            !(
                domNode.selection &&
                (
                    Array.isArray(domNode.selection) &&
                    domNode.selection.length > 1 ||
                    !Array.isArray(domNode.selection) &&
                    Object.keys(domNode.selection).length > 1
                )
            )
        )
    }
    /**
     * Determines current state url.
     * @returns URL.
     */
    determineStateURL = (): StateURL => {
        const parameter: NormalizedConfiguration =
            this.self.normalizeConfiguration(this.urlConfiguration || {})

        if (!isPlainObject(parameter.inputs))
            parameter.inputs = {}

        for (const [name, configuration] of Object.entries(
            this.inputConfigurations
        ))
            if (
                !name.includes('.') &&
                configuration.domNode &&
                (
                    configuration.domNode.dirty ||
                    /*
                        NOTE: This input seems to have limited input state
                        support, so we have to consider this.
                    */
                    configuration.domNode.dirty !== false &&
                    (
                        configuration.domNode.constructor as
                            unknown as
                            StaticWebComponent
                    ).webComponentAdapterWrapped !== 'react'
                )
            ) {
                /*
                    NOTE: Initial values derived from existing state url
                    shouldn't be a problem because of the prior condition.
                */
                let serializedValue: unknown = null
                let useValue = false

                if (this.isDeterminedStateValueNeeded(name)) {
                    serializedValue = configuration.serializer ?
                        configuration.serializer(
                            configuration.value
                        ) :
                        configuration.value
                    useValue =
                        JSON.stringify(serializedValue).length <
                        this.resolvedConfiguration
                            .urlConfigurationCharacterLimit
                }

                if (parameter.inputs[name]) {
                    const input = parameter.inputs[name]
                    if (!input.properties)
                        input.properties = {}

                    if (
                        this.inputConfigurations[name].value !==
                            input.properties.value
                    )
                        if (useValue)
                            input.properties.value = serializedValue
                        else {
                            delete input.properties.value

                            if (Object.keys(input.properties).length === 0)
                                delete input.properties

                            if (Object.keys(input).length === 0)
                                delete parameter.inputs[name]
                        }
                } else if (useValue && this.isDeterminedStateValueNeeded(name))
                    parameter.inputs[name] = {
                        properties: {value: serializedValue}
                    }
            }

        if (parameter.evaluations.length === 0)
            delete (parameter as Partial<NormalizedConfiguration>).evaluations

        if (parameter.tag.values.length === 0)
            delete (parameter.tag as Partial<NormalizedConfiguration['tag']>)
                .values
        if (Object.keys(parameter.tag).length === 0)
            delete (parameter as Partial<NormalizedConfiguration>).tag

        // Use only allowed configuration fields.
        const maskedParameter: RecursivePartial<NormalizedConfiguration> =
            mask(parameter, this.resolvedConfiguration.urlConfigurationMask)

        if (
            maskedParameter.inputs &&
            Object.keys(maskedParameter.inputs).length === 0
        )
            delete maskedParameter.inputs

        const result: StateURL = {
            encoded: document.URL, plain: decodeURI(document.URL)
        }
        if (Object.keys(maskedParameter).length) {
            for (const [key, value] of Object.entries(result))
                result[key as keyof StateURL] = (value as string)
                    .replace(
                        new RegExp(
                            `\\?${this.resolvedConfiguration.name}=[^&]*&`, 'g'
                        ),
                        '?'
                    )
                    .replace(
                        new RegExp(
                            `([&?]${this.resolvedConfiguration.name}=[^&]*$)` +
                            `|(&${this.resolvedConfiguration.name}=[^&]*)`,
                            'g'
                        ),
                        ''
                    )

            // Ensure normalized urls via recursive property sorting.
            const allKeys: Array<string> = []
            const seenKeys: Mapping<null> = {}
            // First, just determine all available keys.
            JSON.stringify(
                maskedParameter,
                (key: string, value: unknown): unknown => {
                    if (!Object.prototype.hasOwnProperty.call(seenKeys, key)) {
                        allKeys.push(key)
                        seenKeys[key] = null
                    }

                    return value
                }
            )
            allKeys.sort()
            // Now do the real serializing job.
            const value: string = JSON.stringify(maskedParameter, allKeys, '')

            const encodedQueryParameter =
                `${this.resolvedConfiguration.name}=` +
                encodeURIComponent(value)
            const queryParameter =
                `${this.resolvedConfiguration.name}=${value}`

            if (result.plain.includes('?')) {
                if (!(
                    result.plain.endsWith('?') || result.plain.endsWith('&')
                )) {
                    result.encoded += '&'
                    result.plain += '&'
                }
            } else {
                result.encoded += '?'
                result.plain += '?'
            }
            result.encoded += encodedQueryParameter
            result.plain += queryParameter
        }

        return result
    }
    /**
     * Tracks given data if the tracking environment exists.
     * @param name - Event name to trigger.
     * @param data - Data to track.
     * @returns "false" if event is cancelable, and at least one of the event
     * handlers which received event called "Event.eventDefault()" and "true"
     * otherwise.
     */
    triggerEvent(name: string, data: Mapping<unknown>): boolean {
        /*
            NOTE: We should forward runtime data to avoid unexpected behavior
            if gtm or configured tracking tool manipulates given data.
        */
        if (Object.prototype.hasOwnProperty.call(data, 'reference'))
            data.reference = copy(data.reference)

        return this.dispatchEvent(new CustomEvent(name, {detail: data}))
    }
    /**
     * Renders user interaction re-captcha version if the corresponding
     * placeholder is available.
     * @returns A boolean indicating if a fallback node was found to render.
     */
    updateReCaptchaFallbackToken(): boolean {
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
            this.reCaptchaFallbackInput &&
            (
                this.resolvedConfiguration.showAll ||
                this.resolvedConfiguration.reCaptcha.key.v2 &&
                (this.resolvedConfiguration.target as TargetConfiguration).url
            )
        ) {
            this.reCaptchaPromise =
                new Promise((resolve: (result: null | string) => void) => {
                    this.reCaptchaPromiseResolver = resolve
                })

            this.reCaptchaFallbackInput.removeAttribute('valid')
            this.reCaptchaFallbackInput.setAttribute('invalid', '')

            if (this.reCaptchaFallbackRendered)
                window.grecaptcha.reset()
            else {
                this.reCaptchaFallbackInput.removeAttribute('dirty')
                this.reCaptchaFallbackInput.setAttribute('pristine', '')

                this.reCaptchaFallbackRendered = true
                /*
                    NOTE: We do not have to wait for the re-captcha ready event
                    since re-captcha 3 is always triggered first, so we can
                    assume it is already there.
                */
                window.grecaptcha.render(
                    this.reCaptchaFallbackInput,
                    {
                        callback: (token: string): void => {
                            this.reCaptchaToken = token
                            this.reCaptchaPromiseResolver(this.reCaptchaToken)

                            if (!this.reCaptchaFallbackInput)
                                return

                            this.reCaptchaFallbackInput
                                .removeAttribute('invalid')
                            this.reCaptchaFallbackInput
                                .setAttribute('valid', '')

                            this.reCaptchaFallbackInput
                                .removeAttribute('pristine')
                            this.reCaptchaFallbackInput
                                .setAttribute('dirty', '')
                        },
                        sitekey: this.resolvedConfiguration.reCaptcha.key.v2
                    }
                )

                void this.show(this.reCaptchaFallbackInput)
            }

            return true
        }

        this.reCaptchaPromise = Promise.resolve(null)

        return false
    }
    /**
     * Updates internal saved re-captcha token.
     * @returns Promise resolving to challenge token or null if initialization
     * was unsuccessful.
     */
    updateReCaptchaToken(): Promise<null | string> {
        if (this.reCaptchaFallbackRendered) {
            this.updateReCaptchaFallbackToken()

            return Promise.resolve(null)
        }

        if (this.reCaptchaToken) {
            // NOTE: If called second time reset initializing promise.
            this.reCaptchaToken = null
            this.reCaptchaPromise =
                new Promise((resolve: (result: null | string) => void) => {
                    this.reCaptchaPromiseResolver = resolve
                })
        }

        if (
            window.grecaptcha as unknown &&
            this.resolvedConfiguration.reCaptcha.key.v3 &&
            (this.resolvedConfiguration.target as TargetConfiguration).url
        )
            try {
                window.grecaptcha.ready((): void => {
                    window.grecaptcha.execute(
                        this.resolvedConfiguration.reCaptcha.key.v3,
                        this.resolvedConfiguration.reCaptcha.action
                    ).then(
                        (token: string) => {
                            this.reCaptchaToken = token
                            this.reCaptchaPromiseResolver(this.reCaptchaToken)
                        },
                        () => {
                            this.reCaptchaToken = null
                            this.reCaptchaPromiseResolver(this.reCaptchaToken)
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
            this.reCaptchaToken = null
            this.reCaptchaPromiseResolver(this.reCaptchaToken)
        }

        return this.reCaptchaPromise
    }
    /// endregion
    // endregion
}
// endregion
export const api: WebComponentAPI<typeof AgileForm> = {
    component: AgileForm,
    register: (
        tagName: string = camelCaseToDelimited(AgileForm._name)
    ) => {
        customElements.define(tagName, AgileForm)
    }
}
export default AgileForm

if ((globalContext as Mapping<boolean>).AUTO_DEFINE_AGILE_FORM)
    api.register()

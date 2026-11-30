<!-- !/usr/bin/env markdown
-*- coding: utf-8 -*-
region header
Copyright Torben Sickert (info["~at~"]tsickert.com) 16.12.2012

License
-------

This library written by Torben Sickert stands under a creative commons naming
4.0 international license.
See https://creativecommons.org/licenses/by/4.0/deed.de
endregion -->

<!--|deDE:Projektstatus-->
Project Status
--------------

[![npm](https://img.shields.io/npm/v/agile-form?color=%23d55e5d&label=npm%20package%20version&logoColor=%23d55e5d&style=for-the-badge)](https://www.npmjs.com/package/agile-form)
[![npm downloads](https://img.shields.io/npm/dy/agile-form.svg?style=for-the-badge)](https://www.npmjs.com/package/agile-form)

[![build](https://img.shields.io/github/actions/workflow/status/thaibault/agile-form/build.yaml?style=for-the-badge)](https://github.com/thaibault/agile-form/actions/workflows/build.yaml)
[![build push package](https://img.shields.io/github/actions/workflow/status/thaibault/agile-form/build-package-and-push.yaml?label=build%20push%20package&style=for-the-badge)](https://github.com/thaibault/agile-form/actions/workflows/build-package-and-push.yaml)

[![check types](https://img.shields.io/github/actions/workflow/status/thaibault/agile-form/check-types.yaml?label=check%20types&style=for-the-badge)](https://github.com/thaibault/agile-form/actions/workflows/check-types.yaml)
[![lint](https://img.shields.io/github/actions/workflow/status/thaibault/agile-form/lint.yaml?label=lint&style=for-the-badge)](https://github.com/thaibault/agile-form/actions/workflows/lint.yaml)
[![test](https://img.shields.io/github/actions/workflow/status/thaibault/agile-form/test-coverage-report.yaml?label=test&style=for-the-badge)](https://github.com/thaibault/agile-form/actions/workflows/test-coverage-report.yaml)

[![code coverage](https://img.shields.io/coverallsCoverage/github/thaibault/agile-form?label=code%20coverage&style=for-the-badge)](https://coveralls.io/github/thaibault/agile-form)

[![deploy web documentation](https://img.shields.io/github/actions/workflow/status/thaibault/agile-form/deploy-web-documentation.yaml?label=deploy%20web%20documentation&style=for-the-badge)](https://github.com/thaibault/agile-form/actions/workflows/deploy-web-documentation.yaml)
[![web documentation](https://img.shields.io/website-up-down-green-red/https/tsickert.com/agile-form.svg?label=web-documentation&style=for-the-badge)](https://tsickert.com/agile-form)

[![Open in GitHub Codespaces](https://img.shields.io/badge/Open_in-GitHub_Codespaces-24292f?style=for-the-badge&logo=github)](https://codespaces.new/thaibault/agile-form)

<!--|deDE:Verwendung-->
Use case
--------

Agile-Form is a reusable highly configurable low-code form technology. This
Library enables you to decouple a form data specification from its
representation.

Features included:

- Full input agnostic. Use native inputs or web-components providing its
  internal state via `value`, `invalid` or other input properties.
- Powerful Low-Code-Engine to formulate constraints input or various nested
  element appearance criteria or determine output schema for rest-endpoints.
- Conditionally hide and show various html content determined by the current
  form state.
- Integrated Re-Captcha v3 (no user challenge) and v2 (with user challenge)
  fallback mechanism.
- Powerful dynamic input configuration via input attributes, form attributes,
  configuration given by external endpoint or url query parameter.
- Explicit enable-list capability to allow what to allow to configure via url.
- Fully configurable data transformation and serialization engine.
- Dynamic inter-input configurations. Derive input configurations from other
  dependent input elements or runtime form state.
- Dynamic output evaluation in specified output html elements.
- Automatic button interactions for "submit", "reset", "clear" and "truncate".
- Consolidated form validation state derived by input states.
- Statically type checked and interface specification via Typescript.
- Interactive form build support designed for content management systems.

<div class="wd-table-of-contents">
    <h2 id="content">Content<!--deDE:Inhalt--><!--frFR:Contenu--></h2>
    <!--wd-table-of-contents-->
</div>

Installation
------------

You can install via package manager, simply download the compiled version as
zip file here and inject or request via CDN in HTML:
<!--deDE:
    Sie können das Paket über den Paketmanager installieren oder einfach die
    kompilierte Version als ZIP-Datei hier herunterladen und in HTML einbinden
    oder über ein CDN abrufen:
-->
<!--frFR:
    Vous pouvez installer le paquet via le gestionnaire de paquets ou
    simplement télécharger ici la version compilée sous forme de fichier ZIP,
    puis l'intégrer dans une page HTML ou la récupérer via un CDN:
-->

```bash
npm install agile-form
```

<!--|deDE:Beispiel-->
<!--|frFR:Exemple-->
Example
-------

Here you can see a complete initialization example.
<!--deDE:
    Hier können Sie ein Komplettbeispiel der Initialisierung sehen.
-->
<!--frFR:
    Ici vous pouvez voir un exemple complet d'initialisation.
-->

```JavaScript
import {
    api
} from 'https://unpkg.com/agile-form@latest/dist/bundle/index.js'

api.register()
```

<!--|deDE:Reines HTML Beispiel-->
<!--|frFR:Exemple en HTML pur-->
### Pure HTML example

<!--showExample-->

```HTML
<!doctype html>
<html>
    <head>
        <meta charset="utf-8">
        <!--Prevent browser caching-->
        <meta http-equiv="cache-control" content="no-cache">
        <meta http-equiv="expires" content="0">
        <meta http-equiv="pragma" content="no-cache">

        <title>playground</title>

        <script
            src="https://cdnjs.cloudflare.com/ajax/libs/webcomponentsjs/2.7.0/webcomponents-bundle.js"
        ></script>
        <script
            src="https://cdnjs.cloudflare.com/ajax/libs/webcomponentsjs/2.7.0/custom-elements-es5-adapter.js"
        ></script>

        <script>
            AUTO_DEFINE_AGILE_FORM = true
        </script>
        <script
            type="module"
            src="https://unpkg.com/agile-form@latest/dist/bundle/index.js"
        ></script>
    </head>
    <body>
        <agile-form
            configuration="{
                inputs: {
                    name: {}
                }
            }"
        >
            <div class="agile-form__status-message"></div>

            <div
                class="agile-form__group"
                name="send-report"
                show-if="submitted"
            >
                Form-Result: <pre>${object.represent(getData())}</pre>
            </div>

            <input name="name" />

            <button type="submit">OK</button>
        </agile-form>
    </body>
<html>
```

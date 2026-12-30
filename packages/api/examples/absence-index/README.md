# Did the answers name this company?

Look up a public company domain in the [Broadcastwell Absence Index](https://index.broadcastwell.com/). Start with `hubspot.com`. Try `unlisted.example` next to see what missing coverage looks like.

Each recipe reads a published dataset. It sends only a domain to Broadcastwell and needs no Broadcastwell account or API key. Use a public business domain you can share. Leave out email addresses, private URLs and customer records. Your automation provider may keep a run history or charge for tasks.

[Open the example response](https://app.broadcastwell.com/api/v1/index/lookup?domain=hubspot.com) or use a terminal.

```sh
curl -fsS 'https://app.broadcastwell.com/api/v1/index/lookup?domain=hubspot.com'
```

## n8n

1. Download the raw [workflow JSON](n8n.json) and [import it into n8n](https://docs.n8n.io/workflows/export-import/). The workflow uses the built-in [HTTP Request](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.httprequest/) node v4.5 in n8n 2.33.0 or later.
2. Open **Look up the domain** and edit the `domain` query parameter.
3. Run the workflow manually. Inspect the JSON output of the HTTP step. The workflow has no schedule and writes nothing to another app.

## Zapier

1. Add a [Code by Zapier JavaScript step](https://help.zapier.com/hc/en-us/articles/8496197098253-JavaScript-code-examples-in-Classic-Zaps). In **Input Data**, set `domain` to `hubspot.com`.
2. Paste [the JavaScript](zapier.js) into the step and test it. This file is a Zapier step body with a top-level return.
3. If `found` is true, each entry in `line_items` gives one category. Keep `response_json` for the original counts, intervals, notes and attribution. A failed request stops the step.

## Make

1. Add [HTTP > Make a request](https://apps.make.com/http). Select **No authentication** and **GET**. Set the URL to `https://app.broadcastwell.com/api/v1/index/lookup`.
2. In **Query parameters**, set `domain` to `hubspot.com`. Choose **Yes** for **Parse response**, then run the module once to see the parsed fields.
3. To work with one category at a time, connect an [Iterator](https://help.make.com/iterator) to the parsed `records` array. Filter that connection on the Boolean `found` being true. Inspect the HTTP result for `message` when it is false.

## Read the result

- **Found.** For each category, pair `named.count` with `named.base` and `cited.count` with `cited.base`. The second count requires both a name and a link. Keep the observation date in `category.captured_on`, any correction in `count_note`, and the evidence link in `index_url`. Never add counts across categories.
- **Outside the release.** If `found` is false, there is no measurement for that domain. Leave count fields blank. A measured zero requires a record with a positive base.
- **Request failed or fields missing.** Stop and check the response. Do not treat an error as missing coverage.

These are dated observations. They say nothing about a product's quality. When sharing a result, credit the Broadcastwell Absence Index and include the release ID, source, license and any changes you made. Use `release` and `framing` in the response for those details.

Want to ask new questions about your company? [Start a free check](https://app.broadcastwell.com/start?utm_source=github&utm_medium=referral&utm_campaign=stores-dec30&utm_content=public-index).

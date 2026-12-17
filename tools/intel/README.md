# Local paste classifier

`node tools/intel/train.js` refits the classifier and verifies the shipped weights.
Use `node tools/intel/train.js --write` to regenerate them, then
`node --test tests/intelmodel.test.js` to print both confusion matrices.
No dependencies, network, clipboard access or player logs are needed.

The offline fit uses 98 synthetic pastes (25 D-scan, 22 local, 51 other).
Formats come from the app's scan and local parsers, not data collected from users.
It uses class-balanced, L2-regularized multinomial logistic regression, 900
deterministic full-batch steps, 20 features including the bias, and six-place
weights. Features describe line structure, units, ID and hull evidence, chat
markers, repeated names, handle patterns, and common English prose/heading
terms. No name or message is stored. Runtime inference reuses the loaded ship
table. The fit pins its six hull names for reproducibility.

`WCIntelModel.predict(text)` returns a kind and an **uncalibrated** softmax score.
A low score (<0.85), invalid input or structural veto yields unsure with score 0.
An explicitly predicted other class can return unsure with its own nonzero score.
The score is not the probability of success in actual play.

## Scope of the tests

The initial 58 handwritten examples cover localized and reordered columns, dates,
chat, malformed pastes, mixed data and unrelated text. They are disjoint from
training; failures helped refine parsing (e.g. numeric speakers) and privacy
guards. A separate 40-paste challenge was added after these adjustments.
Do not fit to these sets. Both are synthetic, not a representative live sample.
The whole-catalog sweep checks **one** layout, not thousands of independent cases.

The model alone can confuse lists of capitalized phrases with pilot names. It
is not a network gate. The app trusts structurally validated native scans/chat
first, and only uses the model as additional evidence for plain local lists.
Some genuine names without distinctive handles therefore need manual selection.
Look at false local classifications and abstentions separately. Future changes
should add new independent formats, not exceptions for specific test names.

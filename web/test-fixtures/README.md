# Test fixtures

Generated images for trying the app by hand (use the gallery button on the Scan screen). They contain no real people or products' packaging.

- `label.png` / `label.svg`: a synthetic ingredient list. In **Ingredients** mode it should find 5 additives (E621, E102, E150d, E330, E471) and mention wheat, milk and soy.
- `barcode.png` / `barcode.svg`: a valid EAN-13 for a public product (3017620422003, Nutella). In **Barcode** mode it needs internet for the Open Food Facts lookup. That product lists no E-numbers, so "No additives found" is the correct result.

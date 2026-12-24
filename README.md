# eggsample.net

Conway's Game of Life, played with eggs. The edges wrap around.

No build step. The scripts are ES modules, so serve the folder rather than opening the file:

    python3 -m http.server

To run the tests:

    npm install
    npx playwright install chromium webkit
    npm test

# designs

random web designs

i'm using this repo to ... re sharpen my blade ...

## designs/matrix

a matrix lookin type thing

#### first attempt
- spawn a grid of `<p>`s across the width and height of the browser viewport (cell width is 16px wide and tall)
- run a tick fn every x ms that:
    - has a 10% chance of adding a 'trail' element to an array of trails, with a random x position and a y position of 0
    - increases the y of each existing trail
    - filters out any trails with a y position greater than the height of the screen (in cell heights)

## designs/cubeworld

- 
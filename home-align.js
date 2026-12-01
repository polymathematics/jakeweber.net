// home page: set the "recently" heading level with the top of the photo of the
// day's frame across the gutter. Where that frame lands depends on how the
// right panel's lists wrap, which changes with the window's width, so it is
// measured rather than set in CSS. If the about text already runs past the
// frame's top, nothing moves: the heading only ever comes down to meet it.
//
// The shimmer squares sit in the room that alignment opens up between about
// and "recently", centred in it so the space above and below them is even.
// They never push "recently" off the frame's line or make the page taller:
// where the room is tight they shrink a little, and where it is too tight
// even for that they stay hidden.

(function(){
const block = document.querySelector(".block.work");
const heading = block && block.querySelector("h2");
const photo = document.querySelector(".right-panel .potd-open");
const squares = document.querySelector(".left-main .shimmer-squares");
const desktop = window.matchMedia("(min-width: 1161px)");
if (!heading || !photo) return;

// the photo's outer rule is an outline standing 5px outside the button
const FRAME_OUT = 5;

// the heading's box starts above its letters; this is the gap between the
// top of the box and the top of the tall letters (the l and t of "recently")
// in 24px Lucida Grande at line-height 1.1, so it is the letters that line up
const LETTER_TOP = 3;

// .left-main's flex gap, which already sits between about and "recently"
const COLUMN_GAP = 28;

const SQ_FULL = 62;   // the squares' size on the live site
const SQ_MIN = 40;    // smaller than this they stop reading as the squares
const SQ_AIR = 18;    // the least space to leave above and below them

function hideSquares(){
if (!squares) return;
squares.style.display = "none";
squares.style.marginTop = "";
}

function align(){
block.style.marginTop = "";
hideSquares();
if (!desktop.matches) return;

const target = photo.getBoundingClientRect().top - FRAME_OUT;
const letters = heading.getBoundingClientRect().top + LETTER_TOP;
const drop = Math.max(0, target - letters);
block.style.marginTop = drop ? drop.toFixed(1) + "px" : "";
if (!squares) return;

// larger screens only: on a window where the page already scrolls, the
// room is better given back than decorated
if (document.documentElement.scrollHeight > window.innerHeight) return;

// the whole space between the bottom of about and the top of "recently"
const room = drop + COLUMN_GAP;
const size = Math.min(SQ_FULL, room - 2 * SQ_AIR);
if (size < SQ_MIN) return;

for (const sq of squares.children){
sq.style.width = size + "px";
sq.style.height = size + "px";
}
squares.style.display = "";
// the squares bring a second flex gap and their own height; the margins
// above and below them take back exactly that, split evenly, so "recently"
// lands where it was
const air = (room - size) / 2;
const margin = (air - COLUMN_GAP).toFixed(1) + "px";
squares.style.marginTop = margin;
block.style.marginTop = margin;
}

align();
window.addEventListener("resize", align);
window.addEventListener("load", align);
if (document.fonts) document.fonts.ready.then(align);
})();

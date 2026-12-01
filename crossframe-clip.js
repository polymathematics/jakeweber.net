// The crossframe classified on the home page. The week list comes from
// crossframe/puzzles/index.js, which crossframed's publish script writes; this
// picks the same puzzle crossframe.html opens on, the newest whose week has
// started.

(function(){
const clip = document.querySelector(".crossframe-clip");
if (!clip) return;

// today as YYYY-MM-DD in the visitor's own time zone, so a new week turns over
// at their midnight on Monday, the same as on the puzzle page
const now = new Date();
const pad = (n) => String(n).padStart(2, "0");
const today = now.getFullYear() + "-" + pad(now.getMonth() + 1) + "-" + pad(now.getDate());

const week = (window.CROSSFRAMED_INDEX || [])
.filter((p) => p.date && p.date <= today)
.sort((a, b) => a.date.localeCompare(b.date) || a.number - b.number)
.pop();

// no week list (or nothing out yet): the ad still works, just without a title
if (week) clip.querySelector(".cc-title").textContent = "No. " + week.number + ": " + week.title;
else clip.querySelector(".cc-title").remove();

// On desktop the ad sits in the empty space under the work list. The home page
// is one window tall when everything fits, so on a short window that space can
// be smaller than the ad. Then it tries a compact version there, then under the
// photo of the day, which has more room. On a window too short for any of them
// the page grows and scrolls (see styleNew.css), and the ad takes whichever
// spot keeps that scroll shortest. Measured rather than set by a media query
// because how much room there is depends on how the work list wraps.
const columns = clip.closest(".left-columns");
const desktop = window.matchMedia("(min-width: 1161px)");
if (!columns) return;

// in order of preference
const SPOTS = [[], ["cc-compact"], ["cc-under-photo"], ["cc-under-photo", "cc-compact"]];
const ALL = ["cc-compact", "cc-under-photo"];

function apply(spot){
columns.classList.remove(...ALL);
columns.classList.add(...spot);
}

function place(){
columns.classList.remove(...ALL);
document.documentElement.classList.remove("home-scrolls");
if (!desktop.matches) return;
let best = null;
let bestHeight = Infinity;
for (const spot of SPOTS){
apply(spot);
const height = document.documentElement.scrollHeight;
// the paper's tilt pokes a pixel or two past its box, which is fine
if (height <= window.innerHeight + 2) return;
if (height < bestHeight){
best = spot;
bestHeight = height;
}
}
apply(best);
// tells the right panel to stop spreading its lists down the extra height
document.documentElement.classList.add("home-scrolls");
}

place();
window.addEventListener("resize", place);
// web fonts and the photo can change heights after this first runs
window.addEventListener("load", place);
})();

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
if (!week){
clip.querySelector(".cc-title").remove();
return;
}

clip.querySelector(".cc-title").textContent = "No. " + week.number + ": " + week.title;
})();

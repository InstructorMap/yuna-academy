// Pure, browser-local comparison. No network, storage, personal details, or analytics events.
const limits = Object.freeze({"24":[0,24],"50":[24,50],"100":[50,100],"more":[100,Infinity]});
const goals = Object.freeze(["initial","clinical","response","special","communication"]);
export function matchesCourse(course, goal="all", hours="all") {
    if (!course || !Number.isFinite(course.hours) || course.hours <= 0 || !Array.isArray(course.goals)) return false;
    if (goal !== "all" && (!goals.includes(goal) || !course.goals.includes(goal))) return false;
    if (hours === "all") return true;
    if (!Object.hasOwn(limits,hours)) return false;
    const [min,max]=limits[hours];
    return course.hours > min && course.hours <= max;
}
export function initializeComparison(doc) {
    const controls=doc.querySelector("#compare-controls"), root=doc.querySelector("#compare-results");
    const goal=doc.querySelector("#compare-goal"), hours=doc.querySelector("#compare-hours");
    const count=doc.querySelector("#compare-count"), empty=doc.querySelector("#compare-empty");
    const reset=doc.querySelector("#compare-reset");
    if (![controls,root,goal,hours,count,empty,reset].every(Boolean)) return;
    const cards=[...root.querySelectorAll(".compare-course")].map(el=>({
        el, hours:Number(el.dataset.hours), goals:(el.dataset.goals||"").split(" ")
    }));
    function render() {
        let visible=0;
        for (const card of cards) {
            const show=matchesCourse(card,goal.value,hours.value);
            card.el.hidden=!show;
            if (show) visible++;
        }
        count.textContent=visible===1?"1 de "+cards.length+" formaciones coincide.":visible+" de "+cards.length+" formaciones coinciden.";
        empty.hidden=visible!==0;
    }
    goal.addEventListener("change",render);
    hours.addEventListener("change",render);
    reset.addEventListener("click",()=>{goal.value="all";hours.value="all";render();goal.focus()});
    controls.hidden=false;
    render();
}
if (typeof document!=="undefined") initializeComparison(document);

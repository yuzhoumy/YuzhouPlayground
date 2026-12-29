var barLocal = document.documentElement.scrollTop

function updateHomeCardVisibility() {
    var card = document.getElementById("home-card")
    if (!card) return

    var shouldHide = window.scrollY < 120
    card.classList.toggle("home-card-hidden", shouldHide)
}

window.addEventListener('scroll', function (e) {
    var newLocal = document.documentElement.scrollTop
    var menu = document.getElementById("menu")
    var home_posts_wrap = document.getElementById("home-posts-wrap")
    var footer = document.getElementById("footer")
    if (barLocal < newLocal) {
        menu.className = "hidden-menu"
    } else {
        menu.className = "show-menu"
    }
    if (home_posts_wrap) {

        if (newLocal <= window.innerHeight - 100)
            menu.className += " menu-color"
        if (newLocal <= 400) {
            home_posts_wrap.style = "top:-" + newLocal / 5 + "px"
            footer.style = "top:" + (150 - newLocal / 5) + "px"
        } else {
            home_posts_wrap.style = "top:-80px"
            footer.style = "top:70px"
        }
    }
    updateHomeCardVisibility()
    barLocal = newLocal
})

window.addEventListener('load', updateHomeCardVisibility)
document.addEventListener('DOMContentLoaded', updateHomeCardVisibility)
updateHomeCardVisibility()


var preBlocks = document.querySelectorAll("pre")
if (preBlocks.length) {
    preBlocks.forEach(function (pre) {
        var code = pre.querySelector("code")
        var label = document.createElement("div")
        label.className = "language"
        label.textContent = code && code.className ? code.className : "Text"
        pre.appendChild(label)
    })

    var scriptBase = new URL(".", document.currentScript.src).href
    var highlightScript = document.createElement("script")
    highlightScript.src = new URL("highlight.min.js", scriptBase).href
    highlightScript.onload = function () {
        preBlocks.forEach(function (pre) {
            var code = pre.querySelector("code")
            if (code) window.hljs.highlightBlock(code)
        })
    }
    document.head.appendChild(highlightScript)
}

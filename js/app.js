const parallaxEls = document.querySelectorAll('.Parallax');

let lastMouse = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
let rafId = null;
let allowParallax = false; // wait until intro animation finishes

function updateParallax(e) {
    const x = e.clientX - window.innerWidth / 2;
    const y = e.clientY - window.innerHeight / 2;
    const maxDist = Math.hypot(window.innerWidth, window.innerHeight) / 2;

    parallaxEls.forEach((el) => {
        const speedX = parseFloat(el.dataset.speedx) || 0;
        const speedY = parseFloat(el.dataset.speedy) || 0;
        const speedZ = parseFloat(el.dataset.speedz) || 0.08;

        const translateX = -x * speedX;
        const translateY = y * speedY;

        const rect = el.getBoundingClientRect();
        const elCenterX = rect.left + rect.width / 2;
        const elCenterY = rect.top + rect.height / 2;
        const dist = Math.hypot(e.clientX - elCenterX, e.clientY - elCenterY);
        const proximity = 1 - Math.min(dist / maxDist, 1);

        const zPx = proximity * speedZ * 600; // pixel translation along Z
        const scale = 1 + proximity * speedZ * 0.6; // subtle scale to enhance depth

        el.style.transform = `translate(calc(-50% + ${translateX}px), calc(-50% + ${translateY}px)) translateZ(${zPx}px) scale(${scale})`;
    });

    rafId = null;
}

window.addEventListener('mousemove', (e) => {
    lastMouse = { x: e.clientX, y: e.clientY };
    if (!allowParallax) return; // ignore mouse movement until intro ends
    if (!rafId) {
        rafId = requestAnimationFrame(() => updateParallax({ clientX: lastMouse.x, clientY: lastMouse.y }));
    }
});

window.addEventListener('resize', () => {
    if (!allowParallax) return;
    if (rafId) return;
    rafId = requestAnimationFrame(() => updateParallax({ clientX: lastMouse.x, clientY: lastMouse.y }));
});

// Intro animation: apply entrance classes then enable parallax
function startIntro() {
    // wait for images inside parallax elements (if any) before animating,
    // but don't wait forever — use a timeout fallback
    function waitForImages(elements, timeout = 3000) {
        const imgs = [];
        elements.forEach(el => {
            if (el.tagName === 'IMG') imgs.push(el);
            // also consider images inside elements
            imgs.push(...Array.from(el.querySelectorAll('img')));
        });

        const uniqueImgs = Array.from(new Set(imgs));
        if (uniqueImgs.length === 0) return Promise.resolve();

        return new Promise((resolve) => {
            let finished = 0;
            const onDone = () => {
                finished++;
                if (finished === uniqueImgs.length) resolve();
            };

            uniqueImgs.forEach(img => {
                if (img.complete && img.naturalWidth !== 0) return onDone();
                const onLoad = () => { cleanup(); onDone(); };
                const onError = () => { cleanup(); onDone(); };
                const cleanup = () => { img.removeEventListener('load', onLoad); img.removeEventListener('error', onError); };
                img.addEventListener('load', onLoad);
                img.addEventListener('error', onError);
            });

            // fallback timeout
            setTimeout(resolve, timeout);
        });
    }

    // sort elements by computed z-index (back -> front)
    const items = Array.from(parallaxEls).map(el => ({ el, z: parseInt(getComputedStyle(el).zIndex) || 0 }))
        .sort((a, b) => a.z - b.z);

    const baseDelay = 140; // ms before first group
    const stagger = 180; // ms between groups

    // read intro duration from CSS variable if available
    const cssIntro = getComputedStyle(document.documentElement).getPropertyValue('--intro-duration') || '2400ms';
    const introDuration = parseFloat(cssIntro) || 2400;


    // group by `data-layer` if present, otherwise by z-index
    const groupsMap = items.reduce((m, it) => {
        const layerKey = it.el.dataset.layer ?? it.el.dataset.group ?? it.z;
        (m[layerKey] ||= []).push(it.el);
        return m;
    }, {});

    // preserve back->front order based on numeric z when possible
    const orderedKeys = Object.keys(groupsMap).sort((a, b) => {
        const na = Number(a);
        const nb = Number(b);
        if (!Number.isNaN(na) && !Number.isNaN(nb)) return na - nb;
        return 0;
    });

    orderedKeys.forEach((key, gi) => {
        const group = groupsMap[key];
        const delay = baseDelay + gi * stagger;
        setTimeout(() => {
            group.forEach(el => {
                if (el.classList.contains('text')) el.classList.add('enter-from-top');
                else el.classList.add('enter-from-bottom');
            });
        }, delay);
    });
    const totalTime = baseDelay + orderedKeys.length * stagger + introDuration + 80;

    // wait for images then run the staggered animation sequence
    waitForImages(parallaxEls, 3500).then(() => {
        setTimeout(() => {
            // finalize entrance: add `entered` so elements stay visible, then remove animation classes
            items.forEach(item => {
                item.el.classList.remove('enter-from-top', 'enter-from-bottom');
                item.el.classList.add('entered');
            });
            allowParallax = true;
            updateParallax({ clientX: lastMouse.x, clientY: lastMouse.y });
        }, totalTime);
    });
}

window.addEventListener('load', startIntro);
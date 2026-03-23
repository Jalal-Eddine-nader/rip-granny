// Web Layout Ad Manager
// Uses standard HTML/CSS overlays to display ads (AdSense, etc.)

let activeInterstitial = null;

export function initWebAds() {
    console.log("Web Ads Initialized");

    // Create Banner Container
    const banner = document.createElement('div');
    banner.id = 'web-ad-banner';
    banner.className = 'ad-banner hidden';
    banner.innerHTML = `
        <div class="ad-placeholder">
            <span>BANNER AD SPACE (320x50)</span>
            <br>
            <small>Replace with AdSense Script</small>
        </div>
    `;
    document.body.appendChild(banner);

    // Create Interstitial Container
    const interstitial = document.createElement('div');
    interstitial.id = 'web-ad-interstitial';
    interstitial.className = 'ad-interstitial hidden';
    interstitial.innerHTML = `
        <div class="ad-content">
            <div class="ad-placeholder large">
                <span>INTERSTITIAL AD SPACE</span>
                <br>
                <small>Replace with AdSense Script</small>
            </div>
            <button id="close-ad-btn">CLOSE AD (X)</button>
        </div>
    `;
    document.body.appendChild(interstitial);

    // Close Logic
    document.getElementById('close-ad-btn').addEventListener('click', () => {
        hideWebInterstitial();
    });

    activeInterstitial = interstitial;

    // Show banner immediately by default?
    showWebBanner();
}

export function showWebBanner() {
    const b = document.getElementById('web-ad-banner');
    if (b) b.classList.remove('hidden');
}

export function hideWebBanner() {
    const b = document.getElementById('web-ad-banner');
    if (b) b.classList.add('hidden');
}

export function showWebInterstitial() {
    if (activeInterstitial) {
        activeInterstitial.classList.remove('hidden');
        activeInterstitial.classList.add('flex'); // Use flex for centering
    }
}

export function hideWebInterstitial() {
    if (activeInterstitial) {
        activeInterstitial.classList.add('hidden');
        activeInterstitial.classList.remove('flex');
    }
}

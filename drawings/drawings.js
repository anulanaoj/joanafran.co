// Filenames come from drawings-data.js (run scripts/generate-drawings-data.js after adding images).
// Size and material by filename; missing entries show TBD.
const DRAWING_INFO = {
    // 'WIN_20250203_17_19_54_Pro.jpg': { size: '30 x 40 cm', material: 'ink on paper' },
};

const IMAGE_FOLDER = 'images_drawings/';
const SEQUENCE_FOLDER = '../sequence_books/';
const MOBILE_QUERY = window.matchMedia('(max-width: 700px)');

const statusEl = document.getElementById('status');
const gridEl = document.getElementById('drawing-grid');
const sequenceGridEl = document.getElementById('sequence-grid');
const lightboxEl = document.getElementById('lightbox');
const lightboxImg = document.getElementById('lightbox-img');
const closeBtn = document.getElementById('lightbox-close');
const prevBtn = document.getElementById('lightbox-prev');
const nextBtn = document.getElementById('lightbox-next');
const infoCloseBtn = document.getElementById('info-close');
const infoPanel = document.getElementById('info-panel');

let activeTile = null;
let dragOffset = null;
let viewerItems = [];
let viewerTiles = [];
let currentIndex = 0;

// Filenames look like WIN_YYYYMMDD_HH_MM_SS_Pro.jpg
function formatDate(file) {
    const m = /^WIN_(\d{4})(\d{2})(\d{2})_(\d{2})_(\d{2})/.exec(file);
    if (!m) return 'unknown';
    const [, y, mo, d, h, mi] = m;
    return `${d}/${mo}/${y} ${h}:${mi}`;
}

function preloadImages(urls) {
    return Promise.all(urls.map(src => new Promise(resolve => {
        const img = new Image();
        img.onload = img.onerror = resolve;
        img.src = src;
    })));
}

function showItem(index) {
    const count = viewerItems.length;
    currentIndex = (index + count) % count;
    const item = viewerItems[currentIndex];
    activeTile = viewerTiles[currentIndex];
    document.getElementById('info-size').textContent = item.size;
    document.getElementById('info-material').textContent = item.material;
    document.getElementById('info-date').textContent = item.date;
    document.getElementById('info-file').textContent = item.file;
    lightboxImg.src = item.src;
    lightboxImg.alt = item.file;
}

function openViewer(items, tiles, index) {
    viewerItems = items;
    viewerTiles = tiles;
    showItem(index);
    infoPanel.style.cssText = '';
    infoPanel.hidden = false;
    if (MOBILE_QUERY.matches) return;
    lightboxEl.hidden = false;
    document.body.style.overflow = 'hidden';
}

function closeViewer() {
    lightboxEl.hidden = true;
    infoPanel.hidden = true;
    document.body.style.overflow = '';
    if (activeTile) activeTile.scrollIntoView({ block: 'center' });
    activeTile = null;
}

closeBtn.addEventListener('click', closeViewer);
infoCloseBtn.addEventListener('click', closeViewer);
prevBtn.addEventListener('click', () => showItem(currentIndex - 1));
nextBtn.addEventListener('click', () => showItem(currentIndex + 1));
document.addEventListener('keydown', e => {
    if (infoPanel.hidden) return;
    if (e.key === 'Escape') closeViewer();
    if (!lightboxEl.hidden && e.key === 'ArrowLeft') showItem(currentIndex - 1);
    if (!lightboxEl.hidden && e.key === 'ArrowRight') showItem(currentIndex + 1);
});

infoPanel.addEventListener('pointerdown', e => {
    if (e.target.closest('button')) return;
    const r = infoPanel.getBoundingClientRect();
    dragOffset = { x: e.clientX - r.left, y: e.clientY - r.top };
    Object.assign(infoPanel.style, {
        left: `${r.left}px`, top: `${r.top}px`, right: 'auto', bottom: 'auto'
    });
    infoPanel.setPointerCapture(e.pointerId);
});
infoPanel.addEventListener('pointermove', e => {
    if (!dragOffset) return;
    const maxX = window.innerWidth - infoPanel.offsetWidth;
    const maxY = window.innerHeight - infoPanel.offsetHeight;
    const x = Math.min(Math.max(e.clientX - dragOffset.x, 0), maxX);
    const y = Math.min(Math.max(e.clientY - dragOffset.y, 0), maxY);
    infoPanel.style.left = `${x}px`;
    infoPanel.style.top = `${y}px`;
});
const endDrag = () => { dragOffset = null; };
infoPanel.addEventListener('pointerup', endDrag);
infoPanel.addEventListener('pointercancel', endDrag);

function makeItem(file, src) {
    const info = DRAWING_INFO[file] || {};
    return {
        file,
        size: info.size || 'TBD',
        material: info.material || 'TBD',
        src,
        date: formatDate(file)
    };
}

function createTiles(items, container) {
    const tiles = items.map((item, index) => {
        const img = document.createElement('img');
        img.src = item.src;
        img.alt = item.file;
        img.addEventListener('click', () => openViewer(items, tiles, index));
        container.append(img);
        return img;
    });
    return tiles;
}

function setupFold(title, section) {
    const toggle = () => {
        const collapsed = section.classList.toggle('collapsed');
        title.setAttribute('aria-expanded', String(!collapsed));
    };
    title.addEventListener('click', toggle);
    title.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            toggle();
        }
    });
}

async function init() {
    const drawingItems = (window.DRAWING_FILES || []).map(file =>
        makeItem(file, IMAGE_FOLDER + encodeURIComponent(file)));
    const sequenceItems = (window.SEQUENCE_FILES || []).map(file =>
        makeItem(file, SEQUENCE_FOLDER + encodeURIComponent(file)));

    await preloadImages([...drawingItems, ...sequenceItems].map(i => i.src));
    statusEl.remove();

    createTiles(drawingItems, gridEl);
    createTiles(sequenceItems, sequenceGridEl);

    document.querySelectorAll('.container').forEach(section => {
        setupFold(section.querySelector('.section-title'), section);
    });
}

init();


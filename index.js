function setupSectionToggles() {
	const aboutLink = document.getElementById('about-link');
	const researchLink = document.getElementById('research-link');
	const selectedWorkLink = document.getElementById('selected-work-link');
	const aboutSection = document.getElementById('about-section');
	const researchSection = document.getElementById('research-section');
	const selectedWorkSection = document.getElementById('selected-work-section');

	const allSections = [aboutSection, researchSection, selectedWorkSection].filter(Boolean);

	function syncMobileNavSectionState() {
		const isMobile = window.matchMedia('(max-width: 880px)').matches;
		if (!isMobile) {
			document.body.classList.remove('nav-section-open');
			return;
		}

		const hasActiveSection = allSections.some((section) => section.classList.contains('active'));
		document.body.classList.toggle('nav-section-open', hasActiveSection);
	}

	function openSection(section) {
		const isMobile = window.matchMedia('(max-width: 880px)').matches;
		if (isMobile) {
			const isActive = section.classList.contains('active');
			allSections.forEach(s => s.classList.remove('active'));
			if (!isActive) section.classList.add('active');
			syncMobileNavSectionState();
		} else {
			section.classList.toggle('active');
			document.body.classList.remove('nav-section-open');
		}
	}

	if (aboutLink && aboutSection) {
		aboutLink.addEventListener('click', function(e) {
			e.preventDefault();
			openSection(aboutSection);
		});
	}

	if (researchLink && researchSection) {
		researchLink.addEventListener('click', function(e) {
			e.preventDefault();
			openSection(researchSection);
		});
	}

	if (selectedWorkLink && selectedWorkSection) {
		selectedWorkLink.addEventListener('click', function(e) {
			e.preventDefault();
			openSection(selectedWorkSection);
		});
	}
}

function normalizePathSegment(segment) {
	return String(segment || '').replace(/^\/+|\/+$/g, '');
}

function getMediaFromPath(pathValue, mediaIndex) {
	const normalized = normalizePathSegment(pathValue);
	if (!normalized || !mediaIndex || typeof mediaIndex !== 'object') {
		return [];
	}

	if (Array.isArray(mediaIndex[normalized])) {
		return mediaIndex[normalized];
	}

	const withProjectsPrefix = `projects/${normalized}`;
	if (Array.isArray(mediaIndex[withProjectsPrefix])) {
		return mediaIndex[withProjectsPrefix];
	}

	return [];
}

function createMediaElement(filePath, altText) {
	const extension = filePath.split('.').pop().toLowerCase();
	const videoExtensions = new Set(['mp4', 'webm', 'ogg', 'm4v', 'mov']);

	if (videoExtensions.has(extension)) {
		const video = document.createElement('video');
		video.src = filePath;
		video.controls = false;
		video.autoplay = true;
		video.loop = true;
		video.muted = true;
		video.preload = 'metadata';
		video.setAttribute('playsinline', '');
		return video;
	}

	const image = document.createElement('img');
	image.src = filePath;
	image.alt = altText;
	image.loading = 'lazy';
	return image;
}

function getCarouselScrollStep(carouselTrack) {
	const firstItem = carouselTrack.firstElementChild;
	if (!firstItem) {
		return Math.max(200, Math.round(carouselTrack.clientWidth * 0.8));
	}

	const firstItemWidth = firstItem.getBoundingClientRect().width;
	const computedStyles = window.getComputedStyle(carouselTrack);
	const gap = Number.parseFloat(computedStyles.columnGap || computedStyles.gap || '0') || 0;
	return firstItemWidth + gap;
}

function createCarouselControlButton(direction, carouselTrack) {
	const button = document.createElement('button');
	button.type = 'button';
	button.className = `carousel-control carousel-control-${direction}`;
	button.textContent = direction === 'prev' ? '<' : '>';
	button.setAttribute('aria-label', direction === 'prev' ? 'Previous media' : 'Next media');

	button.addEventListener('click', () => {
		const step = getCarouselScrollStep(carouselTrack);
		carouselTrack.scrollBy({
			left: direction === 'prev' ? -step : step,
			behavior: 'smooth'
		});

		requestAnimationFrame(() => {
			button.dispatchEvent(new CustomEvent('carousel:post-scroll'));
		});
	});

	return button;
}

function updateCarouselControls(carouselTrack, prevButton, nextButton) {
	const maxScrollLeft = Math.max(0, carouselTrack.scrollWidth - carouselTrack.clientWidth);
	const threshold = 2;
	const atStart = carouselTrack.scrollLeft <= threshold;
	const atEnd = carouselTrack.scrollLeft >= maxScrollLeft - threshold;

	prevButton.disabled = atStart;
	nextButton.disabled = atEnd;
}

const imageLightboxState = {
	overlay: null,
	media: null,
	prevButton: null,
	nextButton: null,
	files: [],
	index: 0
};

function getImageFiles(files) {
	const imageExtensions = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif', 'avif']);
	return files.filter((filePath) => {
		const extension = filePath.split('.').pop().toLowerCase();
		return imageExtensions.has(extension);
	});
}

function getAllOpenProjectImages() {
	const imageExtensions = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif', 'avif']);
	const images = [];
	document.querySelectorAll('.containertwo.active img.clickable-media').forEach(img => {
		const src = img.getAttribute('src');
		if (src) {
			const ext = src.split('.').pop().toLowerCase().split('?')[0].split('#')[0];
			if (imageExtensions.has(ext)) {
				images.push(src);
			}
		}
	});
	return images;
}

function bindImageTapToLightbox(mediaElement, allowMobile = false) {
	let startX = 0;
	let startY = 0;
	let suppressClick = false;
	const swipeThreshold = 10;

	mediaElement.addEventListener('touchstart', (event) => {
		const touch = event.touches[0];
		if (!touch) {
			return;
		}

		startX = touch.clientX;
		startY = touch.clientY;
		suppressClick = false;
	}, { passive: true });

	mediaElement.addEventListener('touchmove', (event) => {
		const touch = event.touches[0];
		if (!touch) {
			return;
		}

		if (Math.abs(touch.clientX - startX) > swipeThreshold || Math.abs(touch.clientY - startY) > swipeThreshold) {
			suppressClick = true;
		}
	}, { passive: true });

	mediaElement.addEventListener('click', () => {
		if (suppressClick) {
			suppressClick = false;
			return;
		}

		const allImages = getAllOpenProjectImages();
		const src = mediaElement.getAttribute('src');
		const clickedIndex = allImages.indexOf(src);
		openImageLightbox(allImages, clickedIndex >= 0 ? clickedIndex : 0, allowMobile);
	});
}

function updateImageLightboxView() {
	if (!imageLightboxState.overlay || !imageLightboxState.media) {
		return;
	}

	const currentFile = imageLightboxState.files[imageLightboxState.index];
	if (!currentFile) {
		return;
	}

	imageLightboxState.media.src = currentFile;
	imageLightboxState.prevButton.disabled = imageLightboxState.index <= 0;
	imageLightboxState.nextButton.disabled = imageLightboxState.index >= imageLightboxState.files.length - 1;
}

function closeImageLightbox() {
	if (!imageLightboxState.overlay) {
		return;
	}

	imageLightboxState.overlay.classList.remove('active');
	document.body.classList.remove('lightbox-open');
}

function openImageLightbox(files, index, allowMobile = false) {
	if (window.innerWidth <= 880 && !allowMobile) {
		return;
	}

	if (!Array.isArray(files) || files.length === 0) {
		return;
	}

	imageLightboxState.files = files;
	imageLightboxState.index = Math.min(Math.max(index, 0), files.length - 1);
	imageLightboxState.overlay.classList.add('active');
	document.body.classList.add('lightbox-open');
	updateImageLightboxView();
}

function setupImageLightbox() {
	const overlay = document.createElement('div');
	overlay.className = 'lightbox-overlay';
	overlay.innerHTML = `
		<div class="lightbox-content">
			<div class="carousel-controls lightbox-controls">
				<button type="button" class="carousel-control lightbox-prev-btn" aria-label="Previous image">&lt;</button>
				<button type="button" class="carousel-control lightbox-back-btn" aria-label="Close lightbox">&#x2715;</button>
				<button type="button" class="carousel-control lightbox-next-btn" aria-label="Next image">&gt;</button>
			</div>
			<img class="lightbox-media" alt="enlarged project media">
		</div>
	`;

	document.body.appendChild(overlay);

	const backButton = overlay.querySelector('.lightbox-back-btn');
	const prevButton = overlay.querySelector('.lightbox-prev-btn');
	const nextButton = overlay.querySelector('.lightbox-next-btn');
	const media = overlay.querySelector('.lightbox-media');

	imageLightboxState.overlay = overlay;
	imageLightboxState.prevButton = prevButton;
	imageLightboxState.nextButton = nextButton;
	imageLightboxState.media = media;

	backButton.addEventListener('click', () => {
		closeImageLightbox();
	});

	prevButton.addEventListener('click', () => {
		if (imageLightboxState.index > 0) {
			imageLightboxState.index -= 1;
			updateImageLightboxView();
		}
	});

	nextButton.addEventListener('click', () => {
		if (imageLightboxState.index < imageLightboxState.files.length - 1) {
			imageLightboxState.index += 1;
			updateImageLightboxView();
		}
	});

	overlay.addEventListener('click', (event) => {
		if (event.target === overlay) {
			closeImageLightbox();
		}
	});

	media.addEventListener('click', () => {
		closeImageLightbox();
	});

	document.addEventListener('keydown', (event) => {
		if (!imageLightboxState.overlay || !imageLightboxState.overlay.classList.contains('active')) {
			return;
		}

		if (event.key === 'Escape') {
			closeImageLightbox();
		}

		if (event.key === 'ArrowLeft' && imageLightboxState.index > 0) {
			imageLightboxState.index -= 1;
			updateImageLightboxView();
		}

		if (event.key === 'ArrowRight' && imageLightboxState.index < imageLightboxState.files.length - 1) {
			imageLightboxState.index += 1;
			updateImageLightboxView();
		}
	});
}

function loadProjectPdfViewer(viewer) {
	if (viewer.dataset.pdfLoaded) return;
	viewer.dataset.pdfLoaded = 'true';

	const pageCount = viewer.querySelector('.project-pdf-page-count');
	import('./pdf-viewer.js')
		.then(({ initializePdfViewer }) => initializePdfViewer(viewer, viewer.dataset.pdfSrc))
		.catch((error) => {
			pageCount.textContent = 'PDF viewer unavailable';
			console.error('Could not initialize PDF viewer:', error);
		});
}

function renderProjectSection(section, mediaIndex) {
	const sectionElement = document.createElement('section');
	const sectionType = section.type || 'grid';
	const declaredMedia = Array.isArray(section.media) ? section.media : [];
	const hasGridDestinations = sectionType === 'grid' && declaredMedia.some((entry) =>
		typeof entry === 'object' && entry.grid
	);
	sectionElement.className = `project-section layout-${sectionType}${section.keepGridOnMobile ? ' keep-grid-on-mobile' : ''}${section.squareGrid ? ' square-grid' : ''}`;
	if (hasGridDestinations) {
		sectionElement.classList.add('has-grid-destinations');
	}
	if (Number.isInteger(section.columns) && section.columns > 0) {
		sectionElement.classList.add('has-columns');
		sectionElement.style.setProperty('--grid-columns', section.columns);
	}
	if (section.marginTop) {
		sectionElement.style.marginTop = section.marginTop;
	}

	if (section.label) {
		const heading = document.createElement('h3');
		heading.className = 'project-section-title';
		heading.textContent = section.label;
		sectionElement.appendChild(heading);
	}

	const hasLinkedMedia = sectionType === 'grid' && declaredMedia.some((entry) =>
		typeof entry === 'object' && entry.link && entry.link.trim()
	);
	if (hasLinkedMedia) {
		const linkNote = document.createElement('p');
		linkNote.className = 'project-section-link-note';
		linkNote.textContent = 'clicking the images underneath,shows a video on another tab';
		sectionElement.appendChild(linkNote);
	}

	if (sectionType === 'text') {
		const textSource = section.description || '';

		if (textSource) {
			const paragraphs = textSource
				.split(/\n\s*\n|<br\s*\/?>\s*<br\s*\/?>/i)
				.map((part) => part.trim())
				.filter(Boolean);

			if (paragraphs.length > 0) {
				paragraphs.forEach((paragraphText) => {
					const paragraph = document.createElement('p');
					paragraph.className = 'project-section-description';
					paragraph.innerHTML = paragraphText;
					sectionElement.appendChild(paragraph);
				});
			}
		}

		return sectionElement;
	}

	if (sectionType === 'pdf') {
		const pdfViewer = document.createElement('div');
		pdfViewer.className = 'project-pdf project-pdf-viewer';
		pdfViewer.setAttribute('role', 'region');
		pdfViewer.setAttribute('aria-label', section.label || 'PDF viewer');
		pdfViewer.dataset.pdfSrc = section.src;

		const toolbar = document.createElement('div');
		toolbar.className = 'project-pdf-toolbar';
		toolbar.setAttribute('aria-label', 'PDF controls');

		const previousButton = document.createElement('button');
		previousButton.type = 'button';
		previousButton.className = 'project-pdf-control';
		previousButton.dataset.pdfAction = 'previous';
		previousButton.textContent = 'previous';
		previousButton.setAttribute('aria-label', 'Previous page');

		const pageCount = document.createElement('span');
		pageCount.className = 'project-pdf-page-count';
		pageCount.textContent = 'Loading PDF';
		pageCount.setAttribute('aria-live', 'polite');

		const nextButton = document.createElement('button');
		nextButton.type = 'button';
		nextButton.className = 'project-pdf-control';
		nextButton.dataset.pdfAction = 'next';
		nextButton.textContent = 'next';
		nextButton.setAttribute('aria-label', 'Next page');

		toolbar.append(previousButton, pageCount, nextButton);
		if (section.showPdfLinks !== false) {
			const downloadLink = document.createElement('a');
			downloadLink.className = 'project-pdf-control';
			downloadLink.href = section.src;
			downloadLink.download = '';
			downloadLink.textContent = 'download';
			toolbar.appendChild(downloadLink);
		}

		const pagesContainer = document.createElement('div');
		pagesContainer.className = 'project-pdf-pages';
		pagesContainer.setAttribute('aria-label', 'PDF pages');

		pdfViewer.append(toolbar, pagesContainer);
		sectionElement.appendChild(pdfViewer);

		if (section.showPdfLinks !== false) {
			const pdfLink = document.createElement('a');
			pdfLink.className = 'project-pdf-link';
			pdfLink.href = section.src;
			pdfLink.target = '_blank';
			pdfLink.rel = 'noopener';
			pdfLink.textContent = 'open pdf';
			sectionElement.appendChild(pdfLink);
		}

		return sectionElement;
	}

	const mediaWrapper = document.createElement('div');
	mediaWrapper.className = 'project-media';
	let refreshCarouselControls = null;

	if (sectionType === 'carousel') {
		const carouselContainer = document.createElement('div');
		carouselContainer.className = 'carousel-container';
		const prevButton = createCarouselControlButton('prev', mediaWrapper);
		const nextButton = createCarouselControlButton('next', mediaWrapper);
		refreshCarouselControls = () => updateCarouselControls(mediaWrapper, prevButton, nextButton);

		const controlsRow = document.createElement('div');
		controlsRow.className = 'carousel-controls';
		controlsRow.appendChild(prevButton);
		controlsRow.appendChild(nextButton);

		carouselContainer.appendChild(controlsRow);
		carouselContainer.appendChild(mediaWrapper);
		sectionElement.appendChild(carouselContainer);

		mediaWrapper._refreshCarouselControls = refreshCarouselControls;

		mediaWrapper.addEventListener('scroll', () => {
			refreshCarouselControls();
		});

		window.addEventListener('resize', () => {
			refreshCarouselControls();
		});

		prevButton.addEventListener('carousel:post-scroll', () => {
			refreshCarouselControls();
		});

		nextButton.addEventListener('carousel:post-scroll', () => {
			refreshCarouselControls();
		});
	} else {
		if (sectionType === 'grid') {
			const mediaOuter = document.createElement('div');
			mediaOuter.className = 'project-media-outer';
			if (hasGridDestinations) {
				const backButton = document.createElement('button');
				backButton.type = 'button';
				backButton.className = 'grid-navigation-back';
				backButton.textContent = 'back';
				backButton.setAttribute('aria-label', 'Back to image menu');
				backButton.hidden = true;
				mediaOuter.appendChild(backButton);
				sectionElement._gridNavigationBackButton = backButton;
			}
			const scrollHint = document.createElement('div');
			scrollHint.className = 'scroll-hint';
			scrollHint.setAttribute('aria-hidden', 'true');
			scrollHint.textContent = '›';

			const hasFilledCaptions = Array.isArray(section.media) &&
				section.media.some((e) => typeof e === 'object' && e.caption && e.caption.trim());

			if (hasFilledCaptions) {
				const infoBtn = document.createElement('button');
				infoBtn.className = 'grid-info-toggle';
				infoBtn.textContent = 'info';
				infoBtn.setAttribute('aria-pressed', 'false');
				infoBtn.addEventListener('click', () => {
					const active = mediaOuter.classList.toggle('captions-visible');
					infoBtn.setAttribute('aria-pressed', String(active));
				});
				mediaOuter.appendChild(infoBtn);
			}

			mediaOuter.appendChild(mediaWrapper);
			mediaOuter.appendChild(scrollHint);
			sectionElement.appendChild(mediaOuter);
		} else {
			sectionElement.appendChild(mediaWrapper);
		}
	}

	if (section.description) {
		const description = document.createElement('p');
		description.className = 'project-section-description';
		if (section.descriptionAlignLeft) {
			description.classList.add('align-left');
		}
		description.innerHTML = section.description;
		sectionElement.appendChild(description);
	}

	const indexedMedia = declaredMedia.length > 0 ? [] : getMediaFromPath(section.path, mediaIndex);
	const mediaFiles = declaredMedia.length > 0 ? declaredMedia : indexedMedia;
	const backButton = sectionElement._gridNavigationBackButton;
	const renderMediaFiles = (files, isDestinationGrid = false) => {
		mediaWrapper.replaceChildren();
		sectionElement.classList.toggle('showing-destination', isDestinationGrid);
		if (backButton) {
			backButton.hidden = !isDestinationGrid;
		}

		if (files.length === 0 && isDestinationGrid) {
			const emptyMessage = document.createElement('p');
			emptyMessage.className = 'grid-navigation-empty';
			emptyMessage.textContent = 'No images in this grid yet.';
			mediaWrapper.appendChild(emptyMessage);
			return;
		}

		files.forEach((fileEntry) => {
			const filePath = typeof fileEntry === 'object' ? fileEntry.src : fileEntry;
			const imageCaption = typeof fileEntry === 'object' ? fileEntry.caption : null;
			const imageLink = typeof fileEntry === 'object' && fileEntry.link ? fileEntry.link.trim() : '';
			const gridPath = typeof fileEntry === 'object' && fileEntry.grid ? fileEntry.grid : '';
			const lightboxEnabled = section.lightbox !== false && !(typeof fileEntry === 'object' && fileEntry.lightbox === false);
			const altText = (typeof fileEntry === 'object' && fileEntry.alt) || section.alt || section.label || 'project media';
			const mediaElement = createMediaElement(filePath, altText);

			if (typeof fileEntry === 'object' && fileEntry.width) {
				mediaElement.style.width = fileEntry.width;
			}

			if (typeof fileEntry === 'object' && fileEntry.compactOnMobile) {
				mediaElement.classList.add('menu-thumb-compact');
			}

			if (imageCaption) {
				const figure = document.createElement('figure');
				figure.className = 'media-figure';
				const figcaption = document.createElement('figcaption');
				figcaption.className = 'media-caption';
				figcaption.innerHTML = imageCaption;
				figure.appendChild(mediaElement);
				figure.appendChild(figcaption);
				mediaWrapper.appendChild(figure);
			} else {
				mediaWrapper.appendChild(mediaElement);
			}

			if (mediaElement.tagName === 'IMG') {
				if (hasGridDestinations) {
					mediaElement.classList.add('protected-media');
					mediaElement.draggable = false;
					mediaElement.addEventListener('contextmenu', (event) => event.preventDefault());
					mediaElement.addEventListener('dragstart', (event) => event.preventDefault());
				}

				if (gridPath) {
					mediaElement.classList.add('grid-navigation-media');
					mediaElement.setAttribute('role', 'button');
					mediaElement.setAttribute('tabindex', '0');
					const openDestinationGrid = () => {
						renderMediaFiles(getMediaFromPath(gridPath, mediaIndex), true);
					};
					mediaElement.addEventListener('click', openDestinationGrid);
					mediaElement.addEventListener('keydown', (event) => {
						if (event.key === 'Enter' || event.key === ' ') {
							event.preventDefault();
							openDestinationGrid();
						}
					});
				} else if (imageLink) {
					mediaElement.classList.add('linked-media');
					mediaElement.addEventListener('click', () => {
						window.open(imageLink, '_blank', 'noopener');
					});
				} else if (hasGridDestinations || !lightboxEnabled) {
					// images inside a grid-menu's destination grids stay static: no lightbox enlarge
				} else {
					mediaElement.classList.add('clickable-media');
					bindImageTapToLightbox(mediaElement, section.lightboxOnMobile === true);
				}
			}

			if (refreshCarouselControls) {
				const updateOnMediaReady = () => {
					refreshCarouselControls();
				};

				if (mediaElement.tagName === 'IMG') {
					if (mediaElement.complete) {
						refreshCarouselControls();
					} else {
						mediaElement.addEventListener('load', updateOnMediaReady, { once: true });
						mediaElement.addEventListener('error', updateOnMediaReady, { once: true });
					}
				}

				if (mediaElement.tagName === 'VIDEO') {
					mediaElement.addEventListener('loadedmetadata', updateOnMediaReady, { once: true });
					mediaElement.addEventListener('error', updateOnMediaReady, { once: true });
				}
			}
		});
	};

	if (backButton) {
		backButton.addEventListener('click', () => renderMediaFiles(mediaFiles));
	}
	renderMediaFiles(mediaFiles);

	if (refreshCarouselControls) {
		requestAnimationFrame(() => {
			refreshCarouselControls();
		});
	}

	if ((sectionType === 'carousel' || sectionType === 'grid') && mediaFiles.length <= 1) {
		const controls = sectionElement.querySelectorAll('.carousel-control');
		controls.forEach((control) => {
			control.disabled = true;
			control.setAttribute('aria-hidden', 'true');
		});
	}

	if (section.caption) {
		const caption = document.createElement('p');
		caption.className = 'project-section-caption';
		caption.innerHTML = section.caption;
		sectionElement.appendChild(caption);
	}

	return sectionElement;
}

function mergeProjectSectionsForMobile(sections) {
	if (!window.matchMedia('(max-width: 880px)').matches) return sections;

	const isNavigableGrid = (section) => section && section.type === 'grid' &&
		Array.isArray(section.media) && section.media.some((entry) =>
			typeof entry === 'object' && entry.grid
		);
	const isPreservedGrid = (section) => isNavigableGrid(section) || section.keepGridOnMobile === true;
	const allMedia = [];
	sections.forEach((s) => {
		if (!s || s.type === 'text' || isPreservedGrid(s)) return;
		if (Array.isArray(s.media)) allMedia.push(...s.media);
	});

	if (allMedia.length === 0) return sections;

	const merged = [];
	let mediaMerged = false;

	sections.forEach((section) => {
		if (!section) return;

		if (isPreservedGrid(section)) {
			merged.push(section);
			return;
		}

		if (section.type === 'text') {
			merged.push(section);
			return;
		}

		if (Array.isArray(section.media) && section.media.length > 0) {
			if (!mediaMerged) {
				merged.push({ label: '', type: 'carousel', media: allMedia });
				mediaMerged = true;
			}
			return;
		}

		merged.push(section);
	});

	return merged;
}

function renderProject(projectId, projectConfig, mediaIndex) {
	const projectContainer = document.getElementById(projectId);
	if (!projectContainer || !projectConfig) {
		return;
	}

	projectContainer.innerHTML = '';
	projectContainer.classList.add('project-container');

	const rawSections = Array.isArray(projectConfig.sections) ? projectConfig.sections : [];
	const sections = mergeProjectSectionsForMobile(rawSections);
	const appendSections = (selectedSections) => {
		for (let i = 0; i < selectedSections.length; i += 1) {
			const section = selectedSections[i];
			if (section.layoutGroup && selectedSections[i + 1] &&
				selectedSections[i + 1].layoutGroup === section.layoutGroup) {
				const group = document.createElement('div');
				group.className = 'project-section-group';
				group.appendChild(renderProjectSection(section, mediaIndex));
				i += 1;
				group.appendChild(renderProjectSection(selectedSections[i], mediaIndex));
				projectContainer.appendChild(group);
			} else {
				projectContainer.appendChild(renderProjectSection(section, mediaIndex));
			}
		}
	};

	appendSections(sections.filter((section) => section.aboveHeader));

	const projectHeader = document.createElement('header');
	projectHeader.className = 'project-header';

	if (projectConfig.title) {
		const title = document.createElement('h2');
		title.className = 'project-title';
		title.textContent = projectConfig.title;
		projectHeader.appendChild(title);
	}

	if (projectConfig.meta) {
		const infoToggle = document.createElement('button');
		infoToggle.type = 'button';
		infoToggle.className = 'project-info-toggle';
		infoToggle.textContent = 'info';

		const meta = document.createElement('p');
		meta.className = 'project-meta';
		meta.hidden = true;
		meta.innerHTML = projectConfig.meta;

		infoToggle.addEventListener('click', () => {
			meta.hidden = !meta.hidden;
			infoToggle.classList.toggle('active', !meta.hidden);
		});

		projectHeader.appendChild(infoToggle);
		projectHeader.appendChild(meta);
	}

	if (projectHeader.childNodes.length > 0) {
		projectContainer.appendChild(projectHeader);
	}

	appendSections(sections.filter((section) => !section.aboveHeader));
}

async function loadProjectConfig() {
	if (window.projectConfig && window.projectConfig.projects) {
		return window.projectConfig;
	}

	try {
		const response = await fetch('projects/project-config.json');
		if (!response.ok) {
			throw new Error(`Could not load project config (${response.status})`);
		}
		return await response.json();
	} catch (error) {
		console.warn(error.message);
		return { projects: {} };
	}
}

async function initializeProjectRendering() {
	const config = await loadProjectConfig();
	const mediaIndex = window.generatedProjectMediaIndex || {};
	const projects = config.projects || {};

	Object.keys(projects).forEach((projectId) => {
		renderProject(projectId, projects[projectId], mediaIndex);
	});
}

function activateProject(projectId, link) {
	const projectSection = document.getElementById(projectId);
	if (!projectSection) {
		return false;
	}

	document.body.classList.add('menu-accessed');
	document.querySelectorAll('.project-container.active').forEach(section => {
		if (section !== projectSection) section.classList.remove('active');
	});
	document.querySelectorAll('.selected-work-item').forEach(otherLink => otherLink.classList.remove('active'));
	if (link) {
		link.classList.add('active');
	}
	projectSection.classList.add('active');
	projectSection.querySelectorAll('.project-pdf-viewer').forEach(loadProjectPdfViewer);
	projectSection.querySelectorAll('.project-media').forEach(track => {
		if (typeof track._refreshCarouselControls === 'function') {
			requestAnimationFrame(() => track._refreshCarouselControls());
		}
	});
	requestAnimationFrame(() => {
		projectSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
	});
	return true;
}

function openProjectFromHash() {
	const projectId = window.location.hash.substring(1);
	if (!projectId.startsWith('project-')) {
		return;
	}
	const link = document.querySelector(`.selected-work-item[href="#${projectId}"]`);
	activateProject(projectId, link);
}

function setupProjectToggles() {
	const projectLinks = document.querySelectorAll('.selected-work-item');

	projectLinks.forEach(link => {
		link.addEventListener('click', function(e) {
			const href = this.getAttribute('href') || '';
			const projectId = href.startsWith('#') ? href.substring(1) : href;

			if (!projectId.startsWith('project-')) {
				return;
			}

			e.preventDefault();
			if (activateProject(projectId, this)) {
				history.replaceState(null, '', `#${projectId}`);
			}
		});
	});

	window.addEventListener('hashchange', openProjectFromHash);
}

function setupCvToggle() {
	const cvLink = document.getElementById('cv-link');
	const cvContainer = document.getElementById('cv-container');
	if (!cvLink || !cvContainer) {
		return;
	}

	function hideCv() {
		cvContainer.classList.remove('active');
		cvLink.classList.remove('active');
		cvLink.setAttribute('aria-expanded', 'false');
		if (!document.querySelector('.project-container.active')) {
			document.body.classList.remove('menu-accessed');
		}
	}

	function showCv() {
		document.querySelectorAll('.project-container.active').forEach(section => section.classList.remove('active'));
		document.querySelectorAll('.selected-work-item.active').forEach(link => link.classList.remove('active'));
		document.body.classList.add('menu-accessed');
		cvContainer.classList.add('active');
		cvLink.classList.add('active');
		cvLink.setAttribute('aria-expanded', 'true');
	}

	cvLink.addEventListener('click', function(event) {
		event.preventDefault();
		if (cvContainer.classList.contains('active')) {
			hideCv();
		} else {
			showCv();
		}
	});

	document.addEventListener('click', function(event) {
		if (!cvContainer.classList.contains('active')) {
			return;
		}
		if (cvContainer.contains(event.target) || cvLink.contains(event.target)) {
			return;
		}
		hideCv();
	});

	if (window.location.hash === '#cv-container') {
		document.getElementById('about-section').classList.add('active');
		if (window.matchMedia('(max-width: 880px)').matches) {
			document.body.classList.add('nav-section-open');
		}
		showCv();
	}
}

function setupArchiveMenu() {
	const archiveToggleLink = document.getElementById('archive-toggle-link');
	const archiveList = document.getElementById('archive-list');

	if (!archiveToggleLink || !archiveList) {
		return;
	}

	archiveToggleLink.addEventListener('click', function(event) {
		event.preventDefault();
		const isActive = archiveList.classList.toggle('active');
		archiveToggleLink.classList.toggle('active', isActive);
		archiveToggleLink.setAttribute('aria-expanded', String(isActive));
		archiveList.setAttribute('aria-hidden', String(!isActive));
	});
}

function setupNewsletterToggle() {
	const newsletterToggleLink = document.getElementById('newsletter-toggle-link');
	const newsletterSubscribeNote = document.getElementById('newsletter-subscribe-note');

	if (!newsletterToggleLink || !newsletterSubscribeNote) {
		return;
	}

	newsletterToggleLink.addEventListener('click', function(event) {
		event.preventDefault();
		const willShow = newsletterSubscribeNote.hidden;
		newsletterSubscribeNote.hidden = !willShow;
		newsletterToggleLink.setAttribute('aria-expanded', String(willShow));
	});
}

function setupHomeReset() {
	const homeTitle = document.querySelector('.containerone__textleft h1');
	if (!homeTitle) {
		return;
	}

	homeTitle.style.cursor = 'pointer';

	homeTitle.addEventListener('click', function() {
		document
			.querySelectorAll('#about-section, #research-section, #selected-work-section, .containertwo.active')
			.forEach((section) => {
				section.classList.remove('active');
			});

		const newsletterToggleLink = document.getElementById('newsletter-toggle-link');
		const newsletterSubscribeNote = document.getElementById('newsletter-subscribe-note');
		if (newsletterToggleLink && newsletterSubscribeNote) {
			newsletterSubscribeNote.hidden = true;
			newsletterToggleLink.setAttribute('aria-expanded', 'false');
		}

		const archiveToggleLink = document.getElementById('archive-toggle-link');
		const archiveList = document.getElementById('archive-list');
		if (archiveToggleLink && archiveList) {
			archiveToggleLink.classList.remove('active');
			archiveToggleLink.setAttribute('aria-expanded', 'false');
			archiveList.classList.remove('active');
			archiveList.setAttribute('aria-hidden', 'true');
		}

		document.body.classList.remove('menu-accessed');
		document.body.classList.remove('nav-section-open');
		closeImageLightbox();
		window.scrollTo({ top: 0, behavior: 'smooth' });
	});
}

function setupProjectPixel() {
	const syncProjectOpenClass = () => {
		const isProjectOpen = Boolean(document.querySelector('.project-container.active'));
		if (document.body.classList.contains('project-open') !== isProjectOpen) {
			document.body.classList.toggle('project-open', isProjectOpen);
		}
	};

	const observer = new MutationObserver(syncProjectOpenClass);
	document.querySelectorAll('.containertwo').forEach((container) => {
		observer.observe(container, { attributes: true, attributeFilter: ['class'] });
	});
	syncProjectOpenClass();
}

setupSectionToggles();
setupImageLightbox();
initializeProjectRendering().then(openProjectFromHash);
setupProjectToggles();
setupCvToggle();
setupArchiveMenu();
setupNewsletterToggle();
setupHomeReset();
setupProjectPixel();

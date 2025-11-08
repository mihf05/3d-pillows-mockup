// Global variables
let currentRotationX = -20;
let currentRotationY = 20;
let currentScale = 1;
let isDragging = false;
let previousMouseX = 0;
let previousMouseY = 0;
let autoRotate = false;
let autoRotateInterval = null;

// DOM elements
const imageUpload = document.getElementById('imageUpload');
const pillowContainer = document.getElementById('pillowContainer');
const pillow = document.getElementById('pillow');
const pillowImage = document.getElementById('pillowImage');
const pillowImageBack = document.getElementById('pillowImageBack');
const resetBtn = document.getElementById('resetBtn');
const autoRotateBtn = document.getElementById('autoRotateBtn');
const pillowColor = document.getElementById('pillowColor');
const useSampleBtn = document.getElementById('useSampleBtn');

// Sample transparent image (using a data URL for a simple demo - you can replace with actual image)
const sampleImageURL = 'https://i.postimg.cc/qRwPHzL3/soccer-player-team-sport-football-player-jersey-lucas-fbcb79de5014ef59677266580822ceb0.png';

// Initialize
function init() {
    // Set initial rotation
    updatePillowTransform();
    
    // Event listeners
    imageUpload.addEventListener('change', handleImageUpload);
    resetBtn.addEventListener('click', resetView);
    autoRotateBtn.addEventListener('click', toggleAutoRotate);
    pillowColor.addEventListener('input', changePillowColor);
    useSampleBtn.addEventListener('click', loadSampleImage);
    
    // Mouse events for rotation
    pillow.addEventListener('mousedown', startDragging);
    document.addEventListener('mousemove', drag);
    document.addEventListener('mouseup', stopDragging);
    
    // Touch events for mobile
    pillow.addEventListener('touchstart', handleTouchStart);
    document.addEventListener('touchmove', handleTouchMove);
    document.addEventListener('touchend', stopDragging);
    
    // Scroll for zoom
    pillow.addEventListener('wheel', handleZoom);
}

// Handle image upload
function handleImageUpload(event) {
    const file = event.target.files[0];
    
    if (file) {
        const reader = new FileReader();
        
        reader.onload = function(e) {
            pillowImage.src = e.target.result;
            pillowImageBack.src = e.target.result;
            pillowContainer.style.display = 'block';
            
            // Add subtle puffiness effect after image loads
            pillowImage.onload = function() {
                addPilowDepthEffect();
            };
            
            // Smooth scroll to pillow
            setTimeout(() => {
                pillowContainer.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }, 100);
        };
        
        reader.readAsDataURL(file);
    }
}

// Load sample image
function loadSampleImage() {
    pillowImage.src = sampleImageURL;
    pillowImageBack.src = sampleImageURL;
    pillowContainer.style.display = 'block';
    
    // Smooth scroll to pillow
    setTimeout(() => {
        pillowContainer.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 100);
}

// Add depth effect to make it look more like a pillow
function addPilowDepthEffect() {
    // Add slight puffiness with CSS filter
    pillowImage.style.filter = `
        drop-shadow(2px 2px 3px rgba(0, 0, 0, 0.3))
        drop-shadow(-1px -1px 2px rgba(255, 255, 255, 0.5))
        drop-shadow(0 0 20px rgba(255, 255, 255, 0.3))
    `;
}

// Update pillow transform
function updatePillowTransform() {
    pillow.style.transform = `
        rotateX(${currentRotationX}deg) 
        rotateY(${currentRotationY}deg) 
        scale3d(${currentScale}, ${currentScale}, ${currentScale})
    `;
}

// Mouse drag handlers
function startDragging(event) {
    isDragging = true;
    previousMouseX = event.clientX;
    previousMouseY = event.clientY;
    
    if (autoRotate) {
        toggleAutoRotate();
    }
}

function drag(event) {
    if (!isDragging) return;
    
    const deltaX = event.clientX - previousMouseX;
    const deltaY = event.clientY - previousMouseY;
    
    currentRotationY += deltaX * 0.5;
    currentRotationX -= deltaY * 0.5;
    
    // Limit X rotation to prevent flipping
    currentRotationX = Math.max(-90, Math.min(90, currentRotationX));
    
    previousMouseX = event.clientX;
    previousMouseY = event.clientY;
    
    updatePillowTransform();
}

function stopDragging() {
    isDragging = false;
}

// Touch handlers for mobile
let previousTouchX = 0;
let previousTouchY = 0;

function handleTouchStart(event) {
    isDragging = true;
    const touch = event.touches[0];
    previousTouchX = touch.clientX;
    previousTouchY = touch.clientY;
    
    if (autoRotate) {
        toggleAutoRotate();
    }
}

function handleTouchMove(event) {
    if (!isDragging) return;
    
    event.preventDefault();
    const touch = event.touches[0];
    const deltaX = touch.clientX - previousTouchX;
    const deltaY = touch.clientY - previousTouchY;
    
    currentRotationY += deltaX * 0.5;
    currentRotationX -= deltaY * 0.5;
    
    // Limit X rotation
    currentRotationX = Math.max(-90, Math.min(90, currentRotationX));
    
    previousTouchX = touch.clientX;
    previousTouchY = touch.clientY;
    
    updatePillowTransform();
}

// Zoom handler
function handleZoom(event) {
    event.preventDefault();
    
    const delta = event.deltaY > 0 ? -0.05 : 0.05;
    currentScale = Math.max(0.5, Math.min(2, currentScale + delta));
    
    updatePillowTransform();
}

// Reset view
function resetView() {
    currentRotationX = -20;
    currentRotationY = 20;
    currentScale = 1;
    
    pillow.style.transition = 'transform 0.5s ease';
    updatePillowTransform();
    
    setTimeout(() => {
        pillow.style.transition = 'transform 0.1s ease-out';
    }, 500);
}

// Toggle auto rotate
function toggleAutoRotate() {
    autoRotate = !autoRotate;
    
    if (autoRotate) {
        autoRotateBtn.textContent = 'Stop Rotation';
        autoRotateBtn.style.background = 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)';
        
        autoRotateInterval = setInterval(() => {
            currentRotationY += 0.5;
            updatePillowTransform();
        }, 16);
    } else {
        autoRotateBtn.textContent = 'Auto Rotate';
        autoRotateBtn.style.background = 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)';
        
        if (autoRotateInterval) {
            clearInterval(autoRotateInterval);
            autoRotateInterval = null;
        }
    }
}

// Change pillow color
function changePillowColor(event) {
    const color = event.target.value;
    const sideFaces = document.querySelectorAll('.pillow-face.right, .pillow-face.left, .pillow-face.top, .pillow-face.bottom');
    
    // Convert hex to RGB
    const r = parseInt(color.substr(1, 2), 16);
    const g = parseInt(color.substr(3, 2), 16);
    const b = parseInt(color.substr(5, 2), 16);
    
    sideFaces.forEach(face => {
        const pseudo = face.classList.contains('right') ? 'right' :
                      face.classList.contains('left') ? 'left' :
                      face.classList.contains('top') ? 'top' : 'bottom';
        
        // Create gradient based on the side
        let gradient;
        if (pseudo === 'right') {
            gradient = `linear-gradient(to right, rgba(${r-30}, ${g-30}, ${b-30}, 0.9), rgba(${r}, ${g}, ${b}, 0.95), rgba(${r-30}, ${g-30}, ${b-30}, 0.9))`;
        } else if (pseudo === 'left') {
            gradient = `linear-gradient(to left, rgba(${r-50}, ${g-50}, ${b-50}, 0.9), rgba(${r-20}, ${g-20}, ${b-20}, 0.95), rgba(${r-50}, ${g-50}, ${b-50}, 0.9))`;
        } else if (pseudo === 'top') {
            gradient = `linear-gradient(to bottom, rgba(${r+20}, ${g+20}, ${b+20}, 0.9), rgba(${r+40}, ${g+40}, ${b+40}, 0.95), rgba(${r+20}, ${g+20}, ${b+20}, 0.9))`;
        } else {
            gradient = `linear-gradient(to top, rgba(${r-60}, ${g-60}, ${b-60}, 0.9), rgba(${r-40}, ${g-40}, ${b-40}, 0.95), rgba(${r-60}, ${g-60}, ${b-60}, 0.9))`;
        }
        
        // Apply to pseudo element through CSS variable
        face.style.setProperty('--bg-gradient', gradient);
    });
    
    // Update back face
    const backFace = document.querySelector('.pillow-face.back');
    backFace.style.background = `rgba(${r-30}, ${g-30}, ${b-30}, 0.95)`;
}

// Adjust color brightness
function adjustColor(color, amount) {
    const num = parseInt(color.replace("#", ""), 16);
    const r = Math.max(0, Math.min(255, (num >> 16) + amount));
    const g = Math.max(0, Math.min(255, (num >> 8 & 0x00FF) + amount));
    const b = Math.max(0, Math.min(255, (num & 0x0000FF) + amount));
    return "#" + (0x1000000 + (r << 16) + (g << 8) + b).toString(16).slice(1);
}

// Initialize on load
document.addEventListener('DOMContentLoaded', init);

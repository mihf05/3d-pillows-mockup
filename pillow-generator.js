class PillowGenerator {
    constructor() {
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.controls = null;
        this.pillow = null;
        this.autoRotateEnabled = true;
        
        this.init();
        this.setupEventListeners();
    }

    init() {
        const container = document.getElementById('canvas-container');
        
        // Scene setup
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0xf5f7fa);
        
        // Camera setup
        this.camera = new THREE.PerspectiveCamera(
            45,
            container.clientWidth / container.clientHeight,
            0.1,
            1000
        );
        this.camera.position.set(0, 0, 5);
        
        // Renderer setup
        this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        this.renderer.setSize(container.clientWidth, container.clientHeight);
        this.renderer.setPixelRatio(window.devicePixelRatio);
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        container.appendChild(this.renderer.domElement);
        
        // Controls
        this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
        this.controls.enableDamping = true;
        this.controls.dampingFactor = 0.05;
        this.controls.autoRotate = true;
        this.controls.autoRotateSpeed = 2;
        
        // Lighting
        this.setupLighting();
        
        // Handle window resize
        window.addEventListener('resize', () => this.onWindowResize());
        
        // Start animation loop
        this.animate();
    }

    setupLighting() {
        // Ambient light
        const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
        this.scene.add(ambientLight);
        
        // Main directional light (from top-front)
        const mainLight = new THREE.DirectionalLight(0xffffff, 0.8);
        mainLight.position.set(2, 3, 2);
        mainLight.castShadow = true;
        mainLight.shadow.mapSize.width = 2048;
        mainLight.shadow.mapSize.height = 2048;
        this.scene.add(mainLight);
        
        // Fill light (from side)
        const fillLight = new THREE.DirectionalLight(0xffffff, 0.3);
        fillLight.position.set(-2, 1, -1);
        this.scene.add(fillLight);
        
        // Back light
        const backLight = new THREE.DirectionalLight(0xffffff, 0.2);
        backLight.position.set(0, -1, -2);
        this.scene.add(backLight);
    }

    setupEventListeners() {
        const uploadInput = document.getElementById('imageUpload');
        const fabricColorInput = document.getElementById('fabricColor');
        const stitchColorInput = document.getElementById('stitchColor');
        const autoRotateCheckbox = document.getElementById('autoRotate');
        const resetViewBtn = document.getElementById('resetView');
        
        uploadInput.addEventListener('change', (e) => this.handleImageUpload(e));
        fabricColorInput.addEventListener('input', (e) => this.updateFabricColor(e.target.value));
        stitchColorInput.addEventListener('input', (e) => this.updateStitchColor(e.target.value));
        autoRotateCheckbox.addEventListener('change', (e) => {
            this.autoRotateEnabled = e.target.checked;
            this.controls.autoRotate = e.target.checked;
        });
        resetViewBtn.addEventListener('click', () => this.resetView());
    }

    handleImageUpload(event) {
        const file = event.target.files[0];
        if (!file) return;
        
        const loading = document.getElementById('loading');
        const instructions = document.getElementById('instructions');
        
        loading.classList.add('active');
        instructions.classList.add('hidden');
        
        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                this.createPillowFromImage(img);
                loading.classList.remove('active');
            };
            img.src = e.target.result;
        };
        reader.readAsDataURL(file);
    }

    createPillowFromImage(image) {
        // Remove existing pillow
        if (this.pillow) {
            this.scene.remove(this.pillow);
        }
        
        this.pillow = new THREE.Group();
        
        // Create canvas to extract image shape
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        canvas.width = image.width;
        canvas.height = image.height;
        ctx.drawImage(image, 0, 0);
        
        // Get outline points from alpha channel
        const outlinePoints = this.extractOutlinePoints(ctx, canvas.width, canvas.height);
        
        if (outlinePoints.length < 3) {
            alert('Could not detect image outline. Please use a PNG with transparency.');
            return;
        }
        
        // Create pillow geometry
        const fabricColor = document.getElementById('fabricColor').value;
        const stitchColor = document.getElementById('stitchColor').value;
        
        this.createPillowMesh(outlinePoints, image, fabricColor, stitchColor);
        
        this.scene.add(this.pillow);
        this.fitCameraToObject();
    }

    extractOutlinePoints(ctx, width, height) {
        const imageData = ctx.getImageData(0, 0, width, height);
        const data = imageData.data;
        
        // Find bounding box of non-transparent pixels
        let minX = width, minY = height, maxX = 0, maxY = 0;
        
        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                const alpha = data[(y * width + x) * 4 + 3];
                if (alpha > 30) {
                    minX = Math.min(minX, x);
                    minY = Math.min(minY, y);
                    maxX = Math.max(maxX, x);
                    maxY = Math.max(maxY, y);
                }
            }
        }
        
        // Create outline points following the edge
        const points = [];
        const centerX = (minX + maxX) / 2;
        const centerY = (minY + maxY) / 2;
        const scale = 2 / Math.max(maxX - minX, maxY - minY);
        
        // Sample points around the perimeter
        const numPoints = 64;
        for (let i = 0; i < numPoints; i++) {
            const angle = (i / numPoints) * Math.PI * 2;
            const searchRadius = Math.max(maxX - centerX, maxY - centerY);
            
            // Ray cast from center to find edge
            let edgeX = centerX, edgeY = centerY;
            for (let r = 0; r < searchRadius; r += 2) {
                const testX = Math.round(centerX + Math.cos(angle) * r);
                const testY = Math.round(centerY + Math.sin(angle) * r);
                
                if (testX < 0 || testX >= width || testY < 0 || testY >= height) break;
                
                const alpha = data[(testY * width + testX) * 4 + 3];
                if (alpha > 30) {
                    edgeX = testX;
                    edgeY = testY;
                } else if (alpha <= 30 && r > 10) {
                    break;
                }
            }
            
            points.push(new THREE.Vector2(
                (edgeX - centerX) * scale,
                -(edgeY - centerY) * scale
            ));
        }
        
        return points;
    }

    createPillowMesh(outlinePoints, image, fabricColor, stitchColor) {
        // Create main pillow shape with depth
        const shape = new THREE.Shape(outlinePoints);
        
        // Extrude settings for 3D depth
        const extrudeSettings = {
            depth: 0.3,
            bevelEnabled: true,
            bevelThickness: 0.15,
            bevelSize: 0.1,
            bevelSegments: 5,
            curveSegments: 32
        };
        
        const geometry = new THREE.ExtrudeGeometry(shape, extrudeSettings);
        
        // Create fabric texture
        const fabricTexture = this.createFabricTexture(fabricColor);
        
        const material = new THREE.MeshStandardMaterial({
            map: fabricTexture,
            color: new THREE.Color(fabricColor),
            roughness: 0.8,
            metalness: 0.1,
            side: THREE.DoubleSide
        });
        
        const pillowMesh = new THREE.Mesh(geometry, material);
        pillowMesh.castShadow = true;
        pillowMesh.receiveShadow = true;
        
        // Center the mesh
        geometry.center();
        
        this.pillow.add(pillowMesh);
        
        // Add the image on front side
        this.addImageToFront(outlinePoints, image);
        
        // Add the mirrored image on back side
        this.addImageToBack(outlinePoints, image);
        
        // Add stitching seams on front
        this.addStitching(outlinePoints, stitchColor);
        
        // Add stitching seams on back
        this.addStitchingBack(outlinePoints, stitchColor);
    }

    createFabricTexture(color) {
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 512;
        const ctx = canvas.getContext('2d');
        
        // Base fabric color
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, 512, 512);
        
        // Add subtle fabric texture
        const imageData = ctx.getImageData(0, 0, 512, 512);
        const data = imageData.data;
        
        for (let i = 0; i < data.length; i += 4) {
            const noise = (Math.random() - 0.5) * 15;
            data[i] += noise;
            data[i + 1] += noise;
            data[i + 2] += noise;
        }
        
        ctx.putImageData(imageData, 0, 0);
        
        // Add fabric weave pattern
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.03)';
        ctx.lineWidth = 1;
        
        for (let i = 0; i < 512; i += 4) {
            ctx.beginPath();
            ctx.moveTo(i, 0);
            ctx.lineTo(i, 512);
            ctx.stroke();
            
            ctx.beginPath();
            ctx.moveTo(0, i);
            ctx.lineTo(512, i);
            ctx.stroke();
        }
        
        const texture = new THREE.CanvasTexture(canvas);
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.repeat.set(4, 4);
        
        return texture;
    }

    addImageToFront(outlinePoints, image) {
        // Create shape matching the original outline for the image
        const imagePoints = outlinePoints.map(p => 
            new THREE.Vector2(p.x * 0.90, p.y * 0.90)
        );
        
        const imageShape = new THREE.Shape(imagePoints);
        const imageGeometry = new THREE.ShapeGeometry(imageShape);
        
        // Calculate UV coordinates based on image bounds - maintain proper orientation
        const positions = imageGeometry.attributes.position;
        const uvs = [];
        
        let minX = Infinity, maxX = -Infinity;
        let minY = Infinity, maxY = -Infinity;
        
        for (let i = 0; i < positions.count; i++) {
            const x = positions.getX(i);
            const y = positions.getY(i);
            minX = Math.min(minX, x);
            maxX = Math.max(maxX, x);
            minY = Math.min(minY, y);
            maxY = Math.max(maxY, y);
        }
        
        for (let i = 0; i < positions.count; i++) {
            const x = positions.getX(i);
            const y = positions.getY(i);
            // Proper UV mapping to maintain image orientation
            const u = (x - minX) / (maxX - minX);
            const v = (y - minY) / (maxY - minY); // Changed: removed the 1- to fix orientation
            uvs.push(u, v);
        }
        
        imageGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
        
        // Create texture from image with proper settings
        const texture = new THREE.Texture(image);
        texture.needsUpdate = true;
        texture.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
        texture.minFilter = THREE.LinearFilter;
        texture.magFilter = THREE.LinearFilter;
        
        const imageMaterial = new THREE.MeshStandardMaterial({
            map: texture,
            transparent: true,
            side: THREE.DoubleSide,
            roughness: 0.6,
            metalness: 0.05,
            alphaTest: 0.1,
            depthWrite: true
        });
        
        const imageMesh = new THREE.Mesh(imageGeometry, imageMaterial);
        imageMesh.position.z = 0.31; // On top of the pillow surface
        imageMesh.castShadow = true;
        imageMesh.receiveShadow = true;
        
        this.pillow.add(imageMesh);
        
        // Add subtle glow/outline effect around the image
        const glowPoints = imagePoints.map(p => 
            new THREE.Vector2(p.x * 1.02, p.y * 1.02)
        );
        const glowShape = new THREE.Shape(glowPoints);
        const glowGeometry = new THREE.ShapeGeometry(glowShape);
        
        const glowMaterial = new THREE.MeshBasicMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 0.15,
            side: THREE.DoubleSide
        });
        
        const glowMesh = new THREE.Mesh(glowGeometry, glowMaterial);
        glowMesh.position.z = 0.30;
        
        this.pillow.add(glowMesh);
    }

    addImageToBack(outlinePoints, image) {
        // Create shape matching the original outline for the back image
        const imagePoints = outlinePoints.map(p => 
            new THREE.Vector2(p.x * 0.90, p.y * 0.90)
        );
        
        const imageShape = new THREE.Shape(imagePoints);
        const imageGeometry = new THREE.ShapeGeometry(imageShape);
        
        // Calculate UV coordinates - MIRRORED for back side
        const positions = imageGeometry.attributes.position;
        const uvs = [];
        
        let minX = Infinity, maxX = -Infinity;
        let minY = Infinity, maxY = -Infinity;
        
        for (let i = 0; i < positions.count; i++) {
            const x = positions.getX(i);
            const y = positions.getY(i);
            minX = Math.min(minX, x);
            maxX = Math.max(maxX, x);
            minY = Math.min(minY, y);
            maxY = Math.max(maxY, y);
        }
        
        for (let i = 0; i < positions.count; i++) {
            const x = positions.getX(i);
            const y = positions.getY(i);
            // Mirror the U coordinate for back side
            const u = 1 - (x - minX) / (maxX - minX);
            const v = (y - minY) / (maxY - minY);
            uvs.push(u, v);
        }
        
        imageGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
        
        // Create texture from image
        const texture = new THREE.Texture(image);
        texture.needsUpdate = true;
        texture.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
        texture.minFilter = THREE.LinearFilter;
        texture.magFilter = THREE.LinearFilter;
        
        const imageMaterial = new THREE.MeshStandardMaterial({
            map: texture,
            transparent: true,
            side: THREE.DoubleSide,
            roughness: 0.6,
            metalness: 0.05,
            alphaTest: 0.1,
            depthWrite: true
        });
        
        const imageMesh = new THREE.Mesh(imageGeometry, imageMaterial);
        imageMesh.position.z = -0.31; // Back side (negative z)
        imageMesh.castShadow = true;
        imageMesh.receiveShadow = true;
        
        this.pillow.add(imageMesh);
        
        // Add subtle glow/outline effect on back
        const glowPoints = imagePoints.map(p => 
            new THREE.Vector2(p.x * 1.02, p.y * 1.02)
        );
        const glowShape = new THREE.Shape(glowPoints);
        const glowGeometry = new THREE.ShapeGeometry(glowShape);
        
        const glowMaterial = new THREE.MeshBasicMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 0.15,
            side: THREE.DoubleSide
        });
        
        const glowMesh = new THREE.Mesh(glowGeometry, glowMaterial);
        glowMesh.position.z = -0.30;
        
        this.pillow.add(glowMesh);
    }

    addStitching(outlinePoints, stitchColor) {
        // Scale points for stitch placement around the image
        const stitchPoints1 = outlinePoints.map(p => 
            new THREE.Vector3(p.x * 0.92, p.y * 0.92, 0.32)
        );
        
        const stitchPoints2 = outlinePoints.map(p => 
            new THREE.Vector3(p.x * 0.88, p.y * 0.88, 0.32)
        );
        
        // Close the loops
        stitchPoints1.push(stitchPoints1[0].clone());
        stitchPoints2.push(stitchPoints2[0].clone());
        
        // Create double stitch lines
        this.createStitchLine(stitchPoints1, stitchColor);
        this.createStitchLine(stitchPoints2, stitchColor);
        
        // Add dashed stitch effect
        this.createDashedStitch(stitchPoints1, stitchColor);
        this.createDashedStitch(stitchPoints2, stitchColor);
    }

    addStitchingBack(outlinePoints, stitchColor) {
        // Scale points for stitch placement on back side
        const stitchPoints1 = outlinePoints.map(p => 
            new THREE.Vector3(p.x * 0.92, p.y * 0.92, -0.32)
        );
        
        const stitchPoints2 = outlinePoints.map(p => 
            new THREE.Vector3(p.x * 0.88, p.y * 0.88, -0.32)
        );
        
        // Close the loops
        stitchPoints1.push(stitchPoints1[0].clone());
        stitchPoints2.push(stitchPoints2[0].clone());
        
        // Create double stitch lines on back
        this.createStitchLine(stitchPoints1, stitchColor);
        this.createStitchLine(stitchPoints2, stitchColor);
        
        // Add dashed stitch effect on back
        this.createDashedStitch(stitchPoints1, stitchColor);
        this.createDashedStitch(stitchPoints2, stitchColor);
    }

    createStitchLine(points, color) {
        const geometry = new THREE.BufferGeometry().setFromPoints(points);
        const material = new THREE.LineBasicMaterial({
            color: new THREE.Color(color),
            linewidth: 2
        });
        
        const line = new THREE.Line(geometry, material);
        this.pillow.add(line);
    }

    createDashedStitch(points, color) {
        // Create individual stitch segments
        for (let i = 0; i < points.length - 1; i++) {
            const segmentLength = points[i].distanceTo(points[i + 1]);
            const numStitches = Math.floor(segmentLength * 20);
            
            for (let j = 0; j < numStitches; j++) {
                const t1 = j / numStitches;
                const t2 = (j + 0.4) / numStitches;
                
                if (j % 2 === 0) continue; // Create dashed effect
                
                const p1 = new THREE.Vector3().lerpVectors(points[i], points[i + 1], t1);
                const p2 = new THREE.Vector3().lerpVectors(points[i], points[i + 1], t2);
                
                const stitchGeom = new THREE.BufferGeometry().setFromPoints([p1, p2]);
                const stitchMat = new THREE.LineBasicMaterial({
                    color: new THREE.Color(color).multiplyScalar(0.7),
                    linewidth: 1
                });
                
                const stitch = new THREE.Line(stitchGeom, stitchMat);
                this.pillow.add(stitch);
            }
        }
    }

    updateFabricColor(color) {
        if (!this.pillow) return;
        
        this.pillow.children.forEach(child => {
            if (child.material && child.geometry.type.includes('Extrude')) {
                child.material.color = new THREE.Color(color);
                child.material.map = this.createFabricTexture(color);
                child.material.needsUpdate = true;
            }
        });
    }

    updateStitchColor(color) {
        if (!this.pillow) return;
        
        this.pillow.children.forEach(child => {
            if (child.material && child.type === 'Line') {
                child.material.color = new THREE.Color(color);
                child.material.needsUpdate = true;
            }
        });
    }

    resetView() {
        this.camera.position.set(0, 0, 5);
        this.controls.reset();
    }

    fitCameraToObject() {
        if (!this.pillow) return;
        
        const box = new THREE.Box3().setFromObject(this.pillow);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());
        
        const maxDim = Math.max(size.x, size.y, size.z);
        const fov = this.camera.fov * (Math.PI / 180);
        let cameraZ = Math.abs(maxDim / 2 / Math.tan(fov / 2));
        cameraZ *= 1.5; // Zoom out a bit
        
        this.camera.position.set(center.x, center.y, cameraZ);
        this.camera.lookAt(center);
        this.controls.target.copy(center);
        this.controls.update();
    }

    onWindowResize() {
        const container = document.getElementById('canvas-container');
        this.camera.aspect = container.clientWidth / container.clientHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(container.clientWidth, container.clientHeight);
    }

    animate() {
        requestAnimationFrame(() => this.animate());
        this.controls.update();
        this.renderer.render(this.scene, this.camera);
    }
}

// Initialize the application
document.addEventListener('DOMContentLoaded', () => {
    new PillowGenerator();
});

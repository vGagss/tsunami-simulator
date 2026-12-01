
// ============================================
// PROCEDURAL ASTEROID AND ENTRY EFFECTS
// Build 0.5
// ============================================

import * as THREE from 'three';

import { seededRandom } from
    '../environment/terrain.js';

export function createAsteroid(scene, config) {

    const group = new THREE.Group();

    const random = seededRandom(
        config.world.seed + 500
    );

    // ========================================
    // 1. PROCEDURAL ROCK GEOMETRY
    // ========================================

    const geometry = new THREE.IcosahedronGeometry(
        1, 5
    );

    const positions = geometry.attributes.position;

    const colors = [];

    for (let i = 0; i < positions.count; i++) {

        const x = positions.getX(i);
        const y = positions.getY(i);
        const z = positions.getZ(i);

        // Irregular rocky surface.

        const distortion =

            1 +

            Math.sin(x * 8 + y * 5) * 0.08 +

            Math.cos(z * 11 - x * 3) * 0.07 +

            Math.sin(y * 19 + z * 8) * 0.025;

        positions.setXYZ(

            i,

            x * distortion,

            y * distortion,

            z * distortion
        );

        const shade =

            0.25 +

            Math.sin(x * 15 + z * 9) * 0.08 +

            Math.cos(y * 12) * 0.05;

        const color = new THREE.Color(

            shade * 1.15,

            shade,

            shade * 0.85
        );

        colors.push(
            color.r,
            color.g,
            color.b
        );
    }

    geometry.setAttribute(

        'color',

        new THREE.Float32BufferAttribute(
            colors, 3
        )
    );

    geometry.computeVertexNormals();

    const material = new THREE.MeshStandardMaterial({

        vertexColors: true,

        roughness: 0.95,

        metalness: 0.15,

        emissive: 0xff4400,

        emissiveIntensity: 0
    });

    const rock = new THREE.Mesh(
        geometry,
        material
    );

    group.add(rock);

    // ========================================
    // 2. ATMOSPHERIC GLOW TEXTURE
    // ========================================

    const canvas = document.createElement('canvas');

    canvas.width = 128;
    canvas.height = 128;

    const ctx = canvas.getContext('2d');

    const gradient = ctx.createRadialGradient(

        64, 64, 0,

        64, 64, 64
    );

    gradient.addColorStop(
        0, 'rgba(255,255,220,1)'
    );

    gradient.addColorStop(
        0.15, 'rgba(255,190,70,0.9)'
    );

    gradient.addColorStop(
        0.4, 'rgba(255,80,0,0.45)'
    );

    gradient.addColorStop(
        1, 'rgba(255,20,0,0)'
    );

    ctx.fillStyle = gradient;

    ctx.fillRect(0, 0, 128, 128);

    const glowTexture = new THREE.CanvasTexture(
        canvas
    );

    glowTexture.colorSpace = THREE.SRGBColorSpace;

    const glowMaterial = new THREE.SpriteMaterial({

        map: glowTexture,

        transparent: true,

        blending: THREE.AdditiveBlending,

        depthWrite: false,

        opacity: 0
    });

    const glow = new THREE.Sprite(
        glowMaterial
    );

    group.add(glow);

    // ========================================
    // 3. ASTEROID LIGHT SOURCE
    // ========================================

    const light = new THREE.PointLight(

        0xff6600,

        0,

        20
    );

    group.add(light);

    // ========================================
    // 4. FIRE TRAIL PARTICLES
    // ========================================

    const particleCount = 350;

    const particles = [];

    const trailPositions = new Float32Array(
        particleCount * 3
    );

    const trailColors = new Float32Array(
        particleCount * 3
    );

    for (let i = 0; i < particleCount; i++) {

        particles.push({

            position: new THREE.Vector3(),

            velocity: new THREE.Vector3(),

            life: 0,

            maxLife: 1
        });
    }

    const trailGeometry = new THREE.BufferGeometry();

    trailGeometry.setAttribute(

        'position',

        new THREE.BufferAttribute(
            trailPositions, 3
        )
    );

    trailGeometry.setAttribute(

        'color',

        new THREE.BufferAttribute(
            trailColors, 3
        )
    );

    const trailMaterial = new THREE.PointsMaterial({

        size: 0.6,

        map: glowTexture,

        vertexColors: true,

        transparent: true,

        blending: THREE.AdditiveBlending,

        depthWrite: false,

        opacity: 0.85
    });

    const trail = new THREE.Points(

        trailGeometry,

        trailMaterial
    );

    trail.frustumCulled = false;

    scene.add(trail);

    let particleIndex = 0;

    // ========================================
    // 5. FRAGMENTATION EFFECTS
    // ========================================

    const fragments = [];

    const fragmentGeometry =
        new THREE.IcosahedronGeometry(1, 1);

    const fragmentMaterial =
        new THREE.MeshStandardMaterial({

            color: 0x76513b,

            emissive: 0xff4400,

            emissiveIntensity: 0.8
        });

    for (let i = 0; i < 18; i++) {

        const mesh = new THREE.Mesh(

            fragmentGeometry,

            fragmentMaterial
        );

        mesh.visible = false;

        scene.add(mesh);

        fragments.push({

            mesh,

            velocity: new THREE.Vector3(),

            life: 0
        });
    }

    function fragment(position, radius) {

        fragments.forEach(f => {

            f.mesh.visible = true;

            f.mesh.position.copy(position);

            f.mesh.scale.setScalar(

                radius * (0.1 + random() * 0.25)
            );

            f.velocity.set(

                (random() - 0.5) * 4,

                (random() - 0.5) * 4,

                (random() - 0.5) * 4
            );

            f.life = 2 + random() * 2;
        });
    }

    // ========================================
    // 6. UPDATE ASTEROID APPEARANCE
    // ========================================

    function update(state, position, dt, heat) {

        group.visible = true;

        group.position.copy(position);

        // Calculate remaining physical radius.

        const radiusMeters = Math.cbrt(

            (3 * state.mass) /

            (4 * Math.PI * config.asteroid.density)
        );

        // Exaggerate small objects for visibility.
        // Physical mass and radius remain unchanged.

        const visualRadius = Math.max(

            0.035,

            radiusMeters / 1000 * 5
        );

        rock.scale.setScalar(visualRadius);

        rock.rotation.x += dt * 0.6;

        rock.rotation.z += dt * 0.35;

        material.emissiveIntensity = heat * 2.5;

        glowMaterial.opacity = heat;

        glow.scale.setScalar(

            visualRadius * (3 + heat * 5)
        );

        light.intensity = heat * 12;

        // Emit atmospheric fire particles.

        if (heat > 0.03) {

            for (let i = 0; i < 5; i++) {

                const particle =
                    particles[particleIndex];

                particleIndex =

                    (particleIndex + 1) %
                    particleCount;

                particle.position.copy(position);

                particle.position.x +=

                    (random() - 0.5) *
                    visualRadius;

                particle.position.y +=

                    (random() - 0.5) *
                    visualRadius;

                particle.position.z +=

                    (random() - 0.5) *
                    visualRadius;

                particle.velocity.set(

                    (random() - 0.5) * 0.6,

                    (random() - 0.5) * 0.6,

                    (random() - 0.5) * 0.6
                );

                particle.maxLife =

                    0.5 + random() * 1.5;

                particle.life = particle.maxLife;
            }
        }

        return visualRadius;
    }

    // ========================================
    // 7. UPDATE PARTICLES AND FRAGMENTS
    // ========================================

    function updateEffects(dt) {

        particles.forEach((particle, i) => {

            particle.life = Math.max(

                0,

                particle.life - dt
            );

            particle.position.addScaledVector(

                particle.velocity,

                dt
            );

            const brightness =

                particle.life / particle.maxLife;

            trailPositions[i * 3] =

                particle.position.x;

            trailPositions[i * 3 + 1] =

                particle.position.y;

            trailPositions[i * 3 + 2] =

                particle.position.z;

            trailColors[i * 3] = brightness;

            trailColors[i * 3 + 1] =

                brightness * brightness * 0.5;

            trailColors[i * 3 + 2] =

                brightness ** 3 * 0.1;
        });

        trailGeometry.attributes.position
            .needsUpdate = true;

        trailGeometry.attributes.color
            .needsUpdate = true;

        fragments.forEach(f => {

            if (f.life <= 0) return;

            f.life -= dt;

            f.mesh.position.addScaledVector(

                f.velocity,

                dt
            );

            f.mesh.rotation.x += dt;

            f.mesh.rotation.z += dt * 2;

            f.mesh.visible = f.life > 0;
        });
    }

    function reset() {

        group.visible = false;

        particles.forEach(p => {

            p.life = 0;
        });

        fragments.forEach(f => {

            f.life = 0;

            f.mesh.visible = false;
        });

        updateEffects(0);
    }

    function dispose() {

        scene.remove(group);
        scene.remove(trail);

        fragments.forEach(f => {

            scene.remove(f.mesh);
        });

        geometry.dispose();
        material.dispose();

        glowMaterial.dispose();
        glowTexture.dispose();

        trailGeometry.dispose();
        trailMaterial.dispose();

        fragmentGeometry.dispose();
        fragmentMaterial.dispose();
    }

    scene.add(group);

    reset();

    return {

        group,

        rock,

        update,

        updateEffects,

        fragment,

        reset,

        dispose
    };
}

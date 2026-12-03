
// ============================================
// ADVANCED GPU FLOOD WATER RENDERER
// Development Build 0.7
// ============================================

import * as THREE from 'three';

import {
    VERTICAL_SCALE
} from '../environment/terrain.js';

export function createFloodWater(
    solver,
    terrain,
    quality = 'high'
) {

    // ========================================
    // 1. RENDERING RESOLUTION
    // ========================================

    const resolutions = {
        low: 300,
        medium: 500,
        high: 1000
    };

    const resolution =
        resolutions[quality] ?? 500;

    const geometry = new THREE.PlaneGeometry(
        solver.width / 1000,
        solver.length / 1000,
        resolution,
        resolution
    );

    geometry.rotateX(-Math.PI / 2);

    const positions = geometry.attributes.position;

    // Store the actual rendered terrain elevation
    // beneath every graphical water vertex.

    const ground = new Float32Array(
        positions.count
    );

    const physicalGround = new Float32Array(
        positions.count
    );

    for (let i = 0; i < positions.count; i++) {

        const x = positions.getX(i) + (solver.centerX??0)/1000;
        const z = positions.getZ(i) + (solver.centerZ??0)/1000;

        ground[i] = terrain.renderElevation(x, z);

        physicalGround[i] =
            terrain.elevation(x, z);
    }

    geometry.setAttribute(
        'aGround',
        new THREE.BufferAttribute(ground, 1)
    );

    geometry.setAttribute(
        'aPhysicalGround',
        new THREE.BufferAttribute(
            physicalGround,
            1
        )
    );

    // ========================================
    // 2. NUMERICAL WATER DATA TEXTURE
    // ========================================

    const data = new Float32Array(
        solver.nx * solver.nz * 4
    );

    const texture = new THREE.DataTexture(
        data,
        solver.nx,
        solver.nz,
        THREE.RGBAFormat,
        THREE.FloatType
    );

    texture.minFilter = THREE.NearestFilter;
    texture.magFilter = THREE.NearestFilter;

    texture.generateMipmaps = false;

    texture.needsUpdate = true;

    // ========================================
    // 3. SHADER UNIFORMS
    // ========================================

    const uniforms = {

        uWater: {
            value: texture
        },

        uGridSize: {
            value: new THREE.Vector2(
                solver.nx,
                solver.nz
            )
        },

        uWorldSize: {
            value: new THREE.Vector2(
                solver.width / 1000,
                solver.length / 1000
            )
        },

        uTime: {
            value: 0
        },

        uExaggeration: {
            value: 10
        },

        uTerrainScale: {
            value: VERTICAL_SCALE
        },

        uDeepColor: {
            value: new THREE.Color(0x073653)
        },

        uShallowColor: {
            value: new THREE.Color(0x269caa)
        },

        uFoamColor: {
            value: new THREE.Color(0xe4f5f5)
        },

        uSunDirection: {
            value: new THREE.Vector3(
                -0.5, 1, 0.4
            ).normalize()
        }
    };

    // ========================================
    // 4. SHARED SMOOTH TEXTURE SAMPLING
    // ========================================

    const sampling = `

        uniform sampler2D uWater;
        uniform vec2 uGridSize;
        uniform vec2 uWorldSize;

        vec4 readCell(vec2 cell) {

            cell = clamp(
                cell,
                vec2(0.0),
                uGridSize - vec2(1.0)
            );

            return texture2D(
                uWater,
                (cell + 0.5) / uGridSize
            );
        }

        vec4 sampleWater(vec2 uv) {

            vec2 p = uv * uGridSize - 0.5;

            vec2 cell = floor(p);
            vec2 f = fract(p);
            f = f*f*(3.0-2.0*f);

            vec4 a = readCell(cell);

            vec4 b = readCell(
                cell + vec2(1.0, 0.0)
            );

            vec4 c = readCell(
                cell + vec2(0.0, 1.0)
            );

            vec4 d = readCell(
                cell + vec2(1.0, 1.0)
            );

            return mix(
                mix(a, b, f.x),
                mix(c, d, f.x),
                f.y
            );
        }
    `;

    // ========================================
    // 5. WATER MATERIAL
    // ========================================

    const material = new THREE.ShaderMaterial({

        uniforms,

        vertexShader: `

            ${sampling}

            uniform float uTime;
            uniform float uExaggeration;
            uniform float uTerrainScale;

            attribute float aGround;
            attribute float aPhysicalGround;

            varying vec3 vWorldPosition;
            varying vec2 vWaterUV;
            varying float vGround;
            varying float vPhysicalGround;

            void main() {

                vec3 p = position;

                vec2 uv =
                    p.xz / uWorldSize + 0.5;

                vec4 water = sampleWater(uv);

                float depth = water.r;
                float surface = water.g;

                float visualY;

                // Ocean wave exaggeration is visual.
                // Inland water follows the terrain scale.

                if (aPhysicalGround < 0.0) {

                    float exaggeration = mix(
                        uTerrainScale,
                        uExaggeration,
                        smoothstep(
                            0.0,
                            200.0,
                            -aPhysicalGround
                        )
                    );

                    visualY =
                        surface * exaggeration / 1000.0;

                } else {

                    visualY =
                        surface * uTerrainScale / 1000.0;
                }

                // Small decorative surface waves.

                float ripple =
                    sin(p.x * 4.0 +
                        p.z * 2.0 +
                        uTime * 1.5) * 0.0004;

                ripple +=
                    cos(p.x * 7.0 -
                        p.z * 5.0 -
                        uTime) * 0.0002;

                ripple *= smoothstep(
                    0.0,
                    5.0,
                    depth
                );

                // Keep visible water above the ground.

                p.y = max(
                    visualY + ripple,
                    aGround + 0.0005
                );

                vWaterUV = uv;

                vGround = aGround;
                vPhysicalGround = aPhysicalGround;

                vec4 worldPosition =
                    modelMatrix * vec4(p, 1.0);

                vWorldPosition = worldPosition.xyz;

                gl_Position =
                    projectionMatrix *
                    viewMatrix *
                    worldPosition;
            }
        `,

        fragmentShader: `

            ${sampling}

            uniform float uTime;
            uniform float uExaggeration;

            uniform vec3 uDeepColor;
            uniform vec3 uShallowColor;
            uniform vec3 uFoamColor;
            uniform vec3 uSunDirection;

            varying vec3 vWorldPosition;
            varying vec2 vWaterUV;
            varying float vGround;
            varying float vPhysicalGround;

            void main() {

                vec4 water = sampleWater(vWaterUV);

                float depth = water.r;
                float surface = water.g;
                float flow = water.b;

                // Dry land is not rendered as water.

                if (depth < 0.03) discard;

                if (
                    surface <= vPhysicalGround + 0.03
                ) discard;

                vec2 texel = 1.0 / uGridSize;

                float left = sampleWater(
                    vWaterUV - vec2(texel.x, 0.0)
                ).g;

                float right = sampleWater(
                    vWaterUV + vec2(texel.x, 0.0)
                ).g;

                float top = sampleWater(
                    vWaterUV - vec2(0.0, texel.y)
                ).g;

                float bottom = sampleWater(
                    vWaterUV + vec2(0.0, texel.y)
                ).g;

                float slopeX =
                    (right - left) /
                    (2.0 * uWorldSize.x /
                     uGridSize.x * 1000.0);

                float slopeZ =
                    (bottom - top) /
                    (2.0 * uWorldSize.y /
                     uGridSize.y * 1000.0);

                vec2 p = vWorldPosition.xz;

                // Fine procedural surface detail.

                float ripple1 = sin(
                    p.x * 38.0 +
                    p.y * 24.0 +
                    uTime * 2.0
                );

                float ripple2 = cos(
                    p.x * 22.0 -
                    p.y * 45.0 -
                    uTime * 1.5
                );

                float ripple3 = sin(
                    p.x * 65.0 +
                    p.y * 18.0 +
                    uTime * 2.5
                );

                float detail = 1.0 - smoothstep(5.0, 35.0, distance(cameraPosition, vWorldPosition));
                ripple1 *= detail; ripple2 *= detail; ripple3 *= detail;
                vec3 normal = normalize(vec3(
                    -slopeX * uExaggeration +
                        ripple1 * 0.035,

                    1.0,

                    -slopeZ * uExaggeration +
                        ripple2 * 0.035
                ));

                vec3 viewDirection = normalize(
                    cameraPosition - vWorldPosition
                );

                // Depth-dependent water color.

                float depthFactor =
                    smoothstep(0.0, 300.0, depth);

                vec3 color = mix(
                    uShallowColor,
                    uDeepColor,
                    depthFactor
                );

                // Fresnel sky reflection.

                float fresnel = pow(
                    1.0 - max(
                        dot(normal, viewDirection),
                        0.0
                    ),
                    4.0
                );

                color = mix(
                    color,
                    vec3(0.45, 0.65, 0.8),
                    fresnel * 0.55
                );

                // Sunlight specular reflection.

                vec3 reflected = reflect(
                    -uSunDirection,
                    normal
                );

                float specular = pow(
                    max(
                        dot(reflected, viewDirection),
                        0.0
                    ),
                    100.0
                );

                color +=
                    vec3(1.0, 0.92, 0.75) *
                    specular * 0.75;

                // Cosmetic foam based on surface
                // curvature and water movement.

                float curvature = max(
                    0.0,
                    surface -
                    (left + right + top + bottom)
                    * 0.25
                );

                float crestFoam =
                    smoothstep(
                        0.5,
                        8.0,
                        curvature
                    );

                float shoreFoam =
                    (1.0 -
                     smoothstep(0.1, 3.0, depth)) *
                    smoothstep(0.1, 2.0, flow);

                float foamPattern =
                    0.65 +
                    0.35 * ripple1 * ripple2;

                float foam = clamp(
                    (crestFoam + shoreFoam) *
                    foamPattern,
                    0.0,
                    0.85
                );

                color = mix(
                    color,
                    uFoamColor,
                    foam
                );

                color +=
                    (ripple1 + ripple2 + ripple3)
                    * 0.008;

                // Inland floodwater is slightly muddy.

                if (vPhysicalGround > 0.0) {

                    color = mix(
                        color,
                        vec3(0.18, 0.24, 0.20),
                        0.25
                    );
                }

                gl_FragColor = vec4(color, 1.0);

                #include <tonemapping_fragment>
                #include <colorspace_fragment>
            }
        `,

        side: THREE.DoubleSide,

        transparent: false,

        depthWrite: true,
        depthTest: true,

        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1
    });

    const mesh = new THREE.Mesh(
        geometry,
        material
    );

    mesh.position.set((solver.centerX??0)/1000,0,(solver.centerZ??0)/1000);
    mesh.frustumCulled = false;

    // ========================================
    // 6. UPLOAD PHYSICS DATA TO GPU
    // ========================================

    function updateData() {

        for (let i = 0; i < solver.H.length; i++) {

            const offset = i * 4;

            const h = solver.H[i];

            const speed = h > 0.001
                ? Math.hypot(
                    solver.HU[i],
                    solver.HV[i]
                ) / h
                : 0;

            data[offset] = h;

            data[offset + 1] =
                solver.surface[i];

            data[offset + 2] = speed;

            data[offset + 3] =
                solver.maximumFloodDepth[i];
        }

        texture.needsUpdate = true;
    }

    function updateTime(time) {

        uniforms.uTime.value = time;
    }

    function setExaggeration(value) {

        uniforms.uExaggeration.value = value;
    }

    function dispose() {

        texture.dispose();
        geometry.dispose();
        material.dispose();
    }

    updateData();

    return {
        mesh,
        updateData,
        updateTime,
        setExaggeration,
        dispose
    };
}

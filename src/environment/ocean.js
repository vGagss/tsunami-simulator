
// ============================================
// PROCEDURAL GPU OCEAN
// Build 0.3
// ============================================

import * as THREE from 'three';

export function createOcean(config, terrain) {

    // Ocean geometry covers the entire world.
    // Inland fragments are removed by the shader.

    const geometry = new THREE.PlaneGeometry(

        config.world.width,

        config.world.length,

        360,

        360
    );

    geometry.rotateX(-Math.PI / 2);
    geometry.translate(config.world.centerX??0,0,config.world.centerZ??0);

    const coast = terrain.coastParameters;

    const uniforms = {

        uTime: {
            value: 0
        },

        uCenter: {
            value: coast.center
        },

        uIrregularity: {
            value: coast.irregularity
        },

        uPhase1: {
            value: coast.phase1
        },

        uPhase2: {
            value: coast.phase2
        },

        uPhase3: {
            value: coast.phase3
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
                -0.5,
                1,
                0.4
            ).normalize()
        }
    };

    // ========================================
    // VERTEX SHADER
    // Calculates waves on the GPU.
    // ========================================

    const vertexShader = `

        uniform float uTime;

        uniform float uCenter;
        uniform float uIrregularity;

        uniform float uPhase1;
        uniform float uPhase2;
        uniform float uPhase3;

        #include <common>
        #include <logdepthbuf_pars_vertex>
        varying vec3 vWorldPosition;
        varying vec3 vNormal;

        float coastline(float z) {

            return uCenter + uIrregularity * (

                sin(z * 0.035 + uPhase1) * 15.0 +

                sin(z * 0.075 + uPhase2) * 7.0 +

                cos(z * 0.015 + uPhase3) * 12.0 +

                sin(z * 0.15 + uPhase1) * 2.0
            );
        }

        float waveHeight(vec2 p) {

            float wave = 0.0;

            wave += sin(
                p.x * 2.4 +
                p.y * 0.7 +
                uTime * 1.2
            ) * 0.008;

            wave += cos(
                p.x * 1.1 -
                p.y * 3.2 +
                uTime * 0.9
            ) * 0.004;

            wave += sin(
                p.x * 5.0 +
                p.y * 4.0 -
                uTime * 1.8
            ) * 0.002;

            float offshore =
                coastline(p.y) - p.x;

            float fade = smoothstep(
                0.0,
                2.0,
                offshore
            );

            return wave * fade;
        }

        void main() {

            vec3 pos = position;

            pos.y = 0.012 * detail;

            float epsilon = 0.02;

            float dx = (

                waveHeight(
                    pos.xz + vec2(epsilon, 0.0)
                ) -

                waveHeight(
                    pos.xz - vec2(epsilon, 0.0)
                )

            ) / (2.0 * epsilon);

            float dz = (

                waveHeight(
                    pos.xz + vec2(0.0, epsilon)
                ) -

                waveHeight(
                    pos.xz - vec2(0.0, epsilon)
                )

            ) / (2.0 * epsilon);

            vNormal = normalize(
                vec3(-dx, 1.0, -dz)
            );

            vec4 worldPosition =
                modelMatrix * vec4(pos, 1.0);

            vWorldPosition = worldPosition.xyz;

            gl_Position =

                projectionMatrix *

                viewMatrix *

                worldPosition;
            #include <logdepthbuf_vertex>
        }
    `;

    // ========================================
    // FRAGMENT SHADER
    // Water colors, reflections and foam.
    // ========================================

    const fragmentShader = `

        uniform float uTime;

        uniform float uCenter;
        uniform float uIrregularity;

        uniform float uPhase1;
        uniform float uPhase2;
        uniform float uPhase3;

        uniform vec3 uDeepColor;
        uniform vec3 uShallowColor;
        uniform vec3 uFoamColor;
        uniform vec3 uSunDirection;

        #include <common>
        #include <logdepthbuf_pars_fragment>
        varying vec3 vWorldPosition;
        varying vec3 vNormal;

        float coastline(float z) {

            return uCenter + uIrregularity * (

                sin(z * 0.035 + uPhase1) * 15.0 +

                sin(z * 0.075 + uPhase2) * 7.0 +

                cos(z * 0.015 + uPhase3) * 12.0 +

                sin(z * 0.15 + uPhase1) * 2.0
            );
        }

        void main() {

            vec2 p = vWorldPosition.xz;

            float offshore =
                coastline(p.y) - p.x;

            // Never render ocean over inland terrain.
            // A small coastal separation avoids overlap.

            if (offshore <= 0.02) {
                discard;
            }

            // Shallow turquoise coastal water.

            float depthFactor = smoothstep(
                0.0,
                35.0,
                offshore
            );

            vec3 color = mix(

                uShallowColor,

                uDeepColor,

                depthFactor
            );

            // Small procedural surface ripples.

            float ripple1 = sin(

                p.x * 35.0 +

                p.y * 14.0 +

                uTime * 2.0
            );

            float ripple2 = cos(

                p.x * 18.0 -

                p.y * 40.0 -

                uTime * 1.5
            );

            float ripple3 = sin(

                p.x * 60.0 +

                p.y * 25.0 +

                uTime * 2.5
            );

            float detail = 1.0 - smoothstep(5.0, 35.0, distance(cameraPosition, vWorldPosition));
            vec3 normal = normalize(

                vec3(0.0,1.0,0.0) +

                vec3(

                    ripple1 * 0.035 * detail,

                    0.0,

                    ripple2 * 0.035 * detail
                )
            );

            // Fresnel reflection.

            vec3 viewDirection = normalize(

                cameraPosition - vWorldPosition
            );

            float fresnel = pow(

                1.0 - max(

                    dot(normal, viewDirection),

                    0.0
                ),

                4.0
            );

            vec3 skyReflection =
                vec3(0.45, 0.65, 0.80);

            color = mix(

                color,

                skyReflection,

                fresnel * 0.6
            );

            // Sunlight reflections.

            vec3 reflectedSun = reflect(

                -uSunDirection,

                normal
            );

            float specular = pow(

                max(

                    dot(
                        reflectedSun,
                        viewDirection
                    ),

                    0.0
                ),

                100.0
            );

            color +=

                vec3(1.0, 0.92, 0.72) *

                specular * 0.8;

            // Surface detail.

            color +=

                (ripple1 + ripple2 + ripple3) *

                0.012 * detail;

            // Animated coastal foam.

            float foamWave =

                sin(
                    offshore * 14.0 -
                    uTime * 1.5
                ) *

                0.5 + 0.5;

            float coastalFoam =

                1.0 -

                smoothstep(
                    0.02,
                    0.7,
                    offshore
                );

            float foam =

                coastalFoam *

                (0.35 + foamWave * 0.65);

            color = mix(

                color,

                uFoamColor,

                foam * 0.85
            );

            // Distance-based atmospheric haze.

            float distanceToCamera = distance(

                cameraPosition,

                vWorldPosition
            );

            float fog = smoothstep(

                3000.0,

                12000.0,

                distanceToCamera
            );

            color = mix(

                color,

                vec3(0.57, 0.73, 0.82),

                fog * 0.25
            );

            #include <logdepthbuf_fragment>
            gl_FragColor = vec4(color, 1.0);

            #include <tonemapping_fragment>
            #include <colorspace_fragment>
        }
    `;

    const material = new THREE.ShaderMaterial({

        uniforms,

        vertexShader,

        fragmentShader,

        // Opaque water prevents transparency
        // sorting conflicts with the terrain.

        transparent: false,

        depthWrite: true,

        depthTest: true,

        side: THREE.FrontSide,

        polygonOffset: true,

        polygonOffsetFactor: -1,

        polygonOffsetUnits: -1
    });

    const mesh = new THREE.Mesh(

        geometry,

        material
    );

    mesh.frustumCulled = false;

    // No CPU geometry updates are necessary.
    // Only the shader time uniform changes.

    function update(time) {

        uniforms.uTime.value = time;
    }

    return {

        mesh,

        update
    };
}

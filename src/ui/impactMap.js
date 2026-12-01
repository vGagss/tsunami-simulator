
// ============================================
// INTERACTIVE IMPACT LOCATION SELECTOR
// Build 0.3
// ============================================

import * as THREE from 'three';

export function createImpactMap(

    scene,

    renderer,

    camera,

    controls,

    config,

    getWorld
) {

    const raycaster = new THREE.Raycaster();

    const pointer = new THREE.Vector2();

    const marker = new THREE.Group();

    const ring = new THREE.Mesh(

        new THREE.RingGeometry(
            1.2, 1.6, 64
        ),

        new THREE.MeshBasicMaterial({

            color: 0xff9933,

            side: THREE.DoubleSide,

            depthTest: false
        })
    );

    ring.rotation.x = -Math.PI / 2;

    ring.renderOrder = 300;

    marker.add(ring);

    const pillar = new THREE.Mesh(

        new THREE.CylinderGeometry(
            0.12, 0.12, 4, 12
        ),

        new THREE.MeshBasicMaterial({

            color: 0xff9933
        })
    );

    pillar.position.y = 2;

    marker.add(pillar);

    scene.add(marker);

    let active = false;

    let pointerStart = null;

    const savedPosition = new THREE.Vector3();

    const savedTarget = new THREE.Vector3();

    function select(x, z) {

        const world = getWorld();

        x = THREE.MathUtils.clamp(

            x,

            -config.world.width / 2,

            config.world.width / 2
        );

        z = THREE.MathUtils.clamp(

            z,

            -config.world.length / 2,

            config.world.length / 2
        );

        const elevation =

            world.terrain.elevation(x, z);

        const visualElevation =

            world.terrain.renderElevation(x, z);

        const distance =

            world.terrain.distanceToCoast(x, z);

        config.impactLocation.x = x;

        config.impactLocation.z = z;

        config.impactLocation.distanceFromCoast =

            distance;

        config.terrain.distanceToCoast = distance;

        marker.position.set(

            x,

            Math.max(
                0,
                visualElevation
            ) + 0.1,

            z
        );

        document.getElementById('impact-type')
            .textContent = elevation < 0

                ? 'Ocean impact'

                : 'Land impact';

        document.getElementById('impact-coordinates')
            .textContent =

                `X: ${x.toFixed(2)} km | ` +

                `Z: ${z.toFixed(2)} km`;

        document.getElementById('coast-distance')
            .textContent =

                `${(distance / 1000).toFixed(2)} km`;

        document.getElementById('impact-elevation')
            .textContent = elevation < 0

                ? `Ocean depth: ${
                    Math.abs(elevation).toFixed(1)
                } m`

                : `Elevation: ${
                    elevation.toFixed(1)
                } m`;

        document.getElementById('offshore-distance')
            .value = (distance / 1000).toFixed(2);
    }

    function open() {

        if (active) return;

        savedPosition.copy(camera.position);

        savedTarget.copy(controls.target);

        active = true;

        camera.position.set(

            0,

            Math.max(

                config.world.width,

                config.world.length

            ) * 1.35,

            0.01
        );

        controls.target.set(0, 0, 0);

        controls.update();

        document.getElementById('map-panel')
            .classList.remove('hidden');
    }

    function close() {

        if (!active) return;

        active = false;

        camera.position.copy(savedPosition);

        controls.target.copy(savedTarget);

        controls.update();

        document.getElementById('map-panel')
            .classList.add('hidden');
    }

    renderer.domElement.addEventListener(

        'pointerdown',

        event => {

            pointerStart = {

                x: event.clientX,

                y: event.clientY
            };
        }
    );

    renderer.domElement.addEventListener(

        'pointerup',

        event => {

            if (!active || !pointerStart) return;

            const movement = Math.hypot(

                event.clientX - pointerStart.x,

                event.clientY - pointerStart.y
            );

            pointerStart = null;

            if (

                movement > 5 ||

                event.button !== 0

            ) {
                return;
            }

            const bounds =

                renderer.domElement
                    .getBoundingClientRect();

            pointer.x =

                ((event.clientX - bounds.left) /

                bounds.width) * 2 - 1;

            pointer.y =

                -((event.clientY - bounds.top) /

                bounds.height) * 2 + 1;

            raycaster.setFromCamera(
                pointer,
                camera
            );

            const world = getWorld();

            const hits = raycaster.intersectObjects([

                world.terrain.mesh,

                world.ocean.mesh
            ]);

            // Shader-discarded water must also be
            // ignored during CPU raycasting.

            const validHit = hits.find(hit => {

                if (hit.object === world.ocean.mesh) {

                    return hit.point.x <

                        world.terrain.coastline(

                            hit.point.z
                        );
                }

                return true;
            });

            if (validHit) {

                select(

                    validHit.point.x,

                    validHit.point.z
                );
            }
        }
    );

    function setOffshoreDistance(km) {

        if (!Number.isFinite(km) || km < 0) {

            return;
        }

        const world = getWorld();

        const z = config.impactLocation.z;

        let left = -config.world.width / 2;

        let right = world.terrain.coastline(z);

        const target = km * 1000;

        for (let i = 0; i < 35; i++) {

            const middle = (left + right) / 2;

            const distance =

                world.terrain.distanceToCoast(

                    middle,

                    z
                );

            if (distance > target) {

                left = middle;
            }

            else {

                right = middle;
            }
        }

        select(

            (left + right) / 2,

            z
        );
    }

    return {

        marker,

        select,

        open,

        close,

        setOffshoreDistance,

        isActive: () => active
    };
}

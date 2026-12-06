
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

    // Screen-sized locator and independent physical footprint.
    const footprint = new THREE.Mesh(new THREE.RingGeometry(0.98,1,96),
        new THREE.MeshBasicMaterial({color:0xffc36b,side:THREE.DoubleSide,depthTest:false,transparent:true,opacity:0.7}));
    footprint.rotation.x=-Math.PI/2;
    footprint.renderOrder=301;
    scene.add(footprint);
    footprint.visible=false;
    const panel=document.getElementById('map-panel');
    const tools=document.createElement('div');
    tools.innerHTML=`<label>Map coordinates (km)</label><div class="map-coordinate-inputs"><input type="number" step="any" aria-label="X coordinate"><input type="number" step="any" aria-label="Z coordinate"></div><button type="button">Go to coordinates</button><button type="button">Center on selected impact</button><p class="map-instructions">Scroll to zoom. Right-drag to pan. Orange outline: asteroid diameter (not crater diameter).</p>`;
    panel.insertBefore(tools,document.getElementById('confirm-impact'));
    const [inputX,inputZ]=tools.querySelectorAll('input');
    const [go,center]=tools.querySelectorAll('button');
    function centerOnImpact(){
        const delta=new THREE.Vector3(config.impactLocation.x-controls.target.x,0,config.impactLocation.z-controls.target.z);
        camera.position.add(delta); controls.target.add(delta); controls.update();
    }
    go.addEventListener('click',()=>{if(inputX.value===''||inputZ.value==='')return; const x=Number(inputX.value),z=Number(inputZ.value); if(Number.isFinite(x)&&Number.isFinite(z)){select(x,z);centerOnImpact();}});
    center.addEventListener('click',centerOnImpact);
    function updateMarker(){
        const distance=camera.position.distanceTo(marker.position);
        const unitsPerPixel=2*distance*Math.tan(THREE.MathUtils.degToRad(camera.fov/2))/(Math.max(1,renderer.domElement.clientHeight)*camera.zoom);
        marker.scale.setScalar(active?Math.max(0.01,14*unitsPerPixel/1.6):1);
        footprint.visible=active&&marker.visible;
        footprint.position.copy(marker.position);
        footprint.scale.setScalar(Math.max(0.000001,config.asteroid.diameter/2000));
    }
    let active = false;
    let savedRotate=true;
    let savedMax, savedMin, savedDamping, savedPolar, savedZoom, savedPan;

    let pointerStart = null;

    const savedPosition = new THREE.Vector3();

    const savedTarget = new THREE.Vector3();

    function select(x, z) {
        // Reject non-finite coordinates and keep impacts inside the fixed map.
        if (!Number.isFinite(x) || !Number.isFinite(z)) return;
        const cx=config.world.centerX??0, cz=config.world.centerZ??0;
        x=THREE.MathUtils.clamp(x,cx-config.world.width/2,cx+config.world.width/2);
        z=THREE.MathUtils.clamp(z,cz-config.world.length/2,cz+config.world.length/2);

        const world = getWorld();

        const elevation =

            world.terrain.elevation(x, z);

        const visualElevation =

            Math.max(world.terrain.renderElevation(x, z), (world.terrain.waterLevel(x,z) ?? -Infinity)*3/1000);

        const distance =

            world.terrain.distanceToCoast(x, z);

        inputX.value=x.toFixed(3); inputZ.value=z.toFixed(3);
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
            .textContent = world.terrain.initialWaterDepth(x,z)>0 ? (world.terrain.freshwater(x,z)?.wet ? 'Lake / river impact' : 'Ocean impact') : 'Land impact';

        document.getElementById('impact-coordinates')
            .textContent =

                `X: ${x.toFixed(2)} km | ` +

                `Z: ${z.toFixed(2)} km`;

        document.getElementById('coast-distance')
            .textContent =

                `${(distance / 1000).toFixed(2)} km`;

        const waterDepth=world.terrain.initialWaterDepth(x,z);
        document.getElementById('impact-elevation').textContent = waterDepth>0
            ? `Water depth: ${waterDepth.toFixed(1)} m`
            : `Ground elevation: ${elevation.toFixed(1)} m`;

        document.getElementById('offshore-distance')
            .value = (distance / 1000).toFixed(2);
    }

    function open() {

        if (active) return;

        savedPosition.copy(camera.position);

        savedTarget.copy(controls.target);

        active = true;
        savedRotate=controls.enableRotate; controls.enableRotate=false;
        savedMax=controls.maxDistance; savedMin=controls.minDistance;
        savedDamping=controls.enableDamping; savedPolar=controls.maxPolarAngle;
        savedZoom=controls.enableZoom; savedPan=controls.screenSpacePanning;
        controls.enableZoom=false; controls.screenSpacePanning=true;
        controls.enableDamping=false; controls.minDistance=0.5; controls.maxDistance=1200;
        controls.maxPolarAngle=Math.PI/2; controls.update();

        camera.position.set(

            config.impactLocation.x,

            Math.max(

                config.world.width,

                config.world.length

            ) * 0.85,

            config.impactLocation.z + 0.01
        );

        controls.target.set(config.impactLocation.x, 0, config.impactLocation.z);

        controls.update();

        document.getElementById('map-panel')
            .classList.remove('hidden');
    }

    function close() {

        if (!active) return;

        active = false;
        controls.enableZoom=savedZoom; controls.screenSpacePanning=savedPan;
        controls.enableRotate=savedRotate; controls.maxDistance=savedMax; controls.minDistance=savedMin; controls.enableDamping=savedDamping; controls.maxPolarAngle=savedPolar;

        camera.position.copy(savedPosition);

        controls.target.copy(savedTarget);

        controls.update();

        document.getElementById('map-panel')
            .classList.add('hidden');
    }

    // Direct bounded wheel zoom: no accumulated OrbitControls dolly state.
    renderer.domElement.addEventListener('wheel', event => {
        if (!active) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        const units = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 400 : 1;
        const delta = THREE.MathUtils.clamp(event.deltaY * units, -180, 180);
        const offset = camera.position.clone().sub(controls.target);
        const distance = offset.length();
        const next = THREE.MathUtils.clamp(distance * Math.exp(delta * 0.003), 0.5, 1200);
        if (distance > 0) camera.position.copy(controls.target).addScaledVector(offset, next / distance);
        controls.update();
    }, {capture:true, passive:false});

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

                world.ocean.mesh,
                world.streaming.group
            ], true);

            // Shader-discarded water must also be
            // ignored during CPU raycasting.

            const validHit = hits.find(hit => {

                if (hit.object.material === world.ocean.mesh.material) {

                    return hit.point.x <

                        world.terrain.coastline(

                            hit.point.z
                        );
                }

                return true;
            });

            if (!validHit) {
                const point=new THREE.Vector3();
                if(raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),0),point)) select(point.x,point.z);
            }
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

        let left = world.terrain.coastline(z) - Math.max(config.world.width, km*2+100);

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
        updateMarker,

        select,

        open,

        close,

        setOffshoreDistance,

        isActive: () => active
    };
}

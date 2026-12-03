import { HIROSHIMA_J, hiroshimaEquivalent, entryEnergyLoss } from '../physics/energyEquivalent.js';

// ============================================
// TSUNAMI AND FLOOD CONTROL INTERFACE
// Development Build 0.7
// ============================================

import './tsunamiControls.css';

export function createTsunamiControls(
    tsunami,
    playbackUI,
    impactMap
) {

    // ========================================
    // 1. SCIENTIFIC MEASUREMENTS
    // ========================================

    const readings = [

        ['time', 'Elapsed Time'],
        ['height', 'Maximum Surface Rise'],
        ['distance', 'Disturbance Distance'],
        ['speed', 'Maximum Still-Water Wave Speed'],

        ['flood-area', 'Total Area Ever Flooded'],
        ['current-area', 'Currently Flooded Area'],
        ['flood-depth', 'Maximum Flood Depth'],
        ['runup', 'Maximum Run-up Elevation'],
        ['inland', 'Inland Penetration'],

        ['depth', 'Impact Ocean Depth'],
        ['impact-energy', 'Asteroid Kinetic Energy at Impact'],
        ['impact-equivalent', 'Hiroshima Equivalents (Surface Impact)'],
        ['initial-equivalent', 'Hiroshima Equivalents (Before Entry)'],
        ['requested-energy', 'Requested Wave Energy'],
        ['energy', 'Modeled Wave Energy'],
        ['radius', 'Source Radius'],
        ['dt', 'Numerical Time Step'],
        ['grid', 'Numerical Grid Cells'],
        ['actual-speed', 'Effective Playback Speed']
    ];

    const panel = document.createElement('div');

    panel.id = 'tsunami-hud';
    panel.className = 'hidden';

    panel.innerHTML = `

        <div class="tsunami-heading">

            <span>LIVE OCEAN SIMULATION</span>

            <h2>Tsunami & Coastal Flooding</h2>

        </div>

        <details open class="damage-dashboard">
            <summary>Live damage & casualties</summary>
            <p>Educational estimates · currently loaded regions · counts may change as you explore.</p>
            <div class="damage-total">Structures destroyed <strong id="damage-total">0</strong></div>
            <table><thead><tr><th>Category</th><th>Damaged / injured</th><th>Destroyed / killed</th></tr></thead><tbody>
            ${[['Buildings','buildingsDamaged','buildingsDestroyed'],['Houses','housesDamaged','housesDestroyed'],['Vehicles','carsDamaged','carsDestroyed'],['People','peopleInjured','peopleKilled'],['Wildlife','wildlifeInjured','wildlifeKilled']].map(([label,a,b])=>`<tr><th>${label}</th><td id="damage-${a}">0</td><td id="damage-${b}">0</td></tr>`).join('')}
            </tbody></table>
            <p>People represented: <strong id="damage-people">0</strong> · Assumed evacuated: <strong id="damage-peopleEvacuated">0</strong><br>Trees destroyed: <strong id="damage-treesDestroyed">0</strong></p>
        </details>
        <p class="energy-reference">Energy comparison: 1 Hiroshima equivalent = 15 kt TNT (6.276 × 10¹³ J). Energy only, not equivalent damage.</p>
        <div class="tsunami-readings">

            ${readings.map(([id, label]) => `

                <div>

                    <span>${label}</span>

                    <strong id="tsunami-${id}">
                        --
                    </strong>

                </div>

            `).join('')}

        </div>

        <div id="tsunami-warning"></div>

    `;

    document.body.appendChild(panel);

    // ========================================
    // 2. PLAYBACK TOOLBAR
    // ========================================

    const toolbar = document.createElement('div');

    toolbar.id = 'tsunami-toolbar';
    toolbar.className = 'hidden';

    toolbar.innerHTML = `

        <button id="tsunami-pause">
            Pause
        </button>

        <label>

            Simulation Speed

            <select id="tsunami-playback-speed">

                <option value="1">1x</option>
                <option value="10">10x</option>
                <option value="30">30x</option>
                <option value="60" selected>60x</option>
                <option value="120">120x</option>
                <option value="300">300x</option>
                <option value="600">600x</option>

            </select>

        </label>

        <label>

            Offshore Wave Scale

            <select id="tsunami-wave-scale">

                <option value="1" selected>1x</option>
                <option value="3">3x</option>
                <option value="5">5x</option>
                <option value="10">10x</option>
                <option value="25">25x</option>
                <option value="50">50x</option>

            </select>

        </label>

        <label>

            Water Graphics

            <select id="tsunami-quality">

                <option value="low">Low</option>

                <option value="medium" selected>
                    Medium
                </option>

                <option value="high">High</option>

            </select>

        </label>

        <button id="tsunami-overhead">
            Overhead Map
        </button>

        <button id="tsunami-impact-view">
            Impact View
        </button>

        <button id="tsunami-coastal-view">
            Coastal View
        </button>

        <button id="tsunami-hide-readings">
            Hide Data
        </button>

        <button id="tsunami-exit">
            Exit Simulation
        </button>

    `;

    document.body.appendChild(toolbar);

    const get = id => document.getElementById(id);

    // ========================================
    // 3. SHOW AND HIDE INTERFACE
    // ========================================

    function show() {

        get('entry-hud')
            ?.classList.add('hidden');

        get('entry-toolbar')
            ?.classList.add('hidden');

        get('simulation-ui')
            ?.classList.add('hidden');

        panel.classList.remove('hidden');
        toolbar.classList.remove('hidden');

        impactMap.marker.visible = false;

        get('tsunami-pause').textContent =
            'Pause';

        get('tsunami-hide-readings').textContent =
            'Hide Data';

        tsunami.setSpeed(
            Number(
                get('tsunami-playback-speed').value
            )
        );

        // Reset the dropdown and renderer together on each new run.
        get('tsunami-wave-scale').value = '1';
        tsunami.setExaggeration(1);

        tsunami.setQuality(
            get('tsunami-quality').value
        );

        update();
    }

    function hide() {

        panel.classList.add('hidden');

        toolbar.classList.add('hidden');
    }

    // ========================================
    // 4. BUTTON EVENTS
    // ========================================

    get('tsunami-pause')
        .addEventListener('click', event => {

            event.target.textContent =
                tsunami.togglePause()
                    ? 'Resume'
                    : 'Pause';
        });

    get('tsunami-playback-speed')
        .addEventListener('change', event => {

            tsunami.setSpeed(
                Number(event.target.value)
            );
        });

    get('tsunami-wave-scale')
        .addEventListener('change', event => {

            tsunami.setExaggeration(
                Number(event.target.value)
            );
        });

    get('tsunami-quality')
        .addEventListener('change', event => {

            tsunami.setQuality(
                event.target.value
            );
        });

    get('tsunami-overhead')
        .addEventListener(
            'click',
            tsunami.overheadView
        );

    get('tsunami-impact-view')
        .addEventListener(
            'click',
            tsunami.impactView
        );

    get('tsunami-coastal-view')
        .addEventListener(
            'click',
            tsunami.coastalView
        );

    get('tsunami-hide-readings')
        .addEventListener('click', event => {

            panel.classList.toggle('hidden');

            event.target.textContent =
                panel.classList.contains('hidden')
                    ? 'Show Data'
                    : 'Hide Data';
        });

    get('tsunami-exit')
        .addEventListener('click', () => {

            tsunami.stop();

            hide();

            playbackUI.hide();

            get('simulation-ui')
                ?.classList.remove('hidden');

            impactMap.marker.visible = true;
        });

    // ========================================
    // 5. UPDATE LIVE READINGS
    // ========================================

    function setText(id, value) {

        get(`tsunami-${id}`).textContent = value;
    }

    let lastUpdate = 0;

    function update() {

        const status = tsunami.getStatus();
        const s = status.stats;

        if (!status.active || !s) return;

        // Update the DOM only ten times per second.

        const now = performance.now();

        if (now - lastUpdate < 100) return;

        lastUpdate = now;

        const hours = Math.floor(s.time / 3600);

        const minutes = Math.floor(
            (s.time % 3600) / 60
        );

        const seconds = Math.floor(s.time % 60);

        setText(
            'time',
            `${hours}h ${minutes}m ${seconds}s`
        );

        setText(
            'height',
            `${s.peakHeight.toFixed(2)} m`
        );

        setText(
            'distance',
            `${(s.maximumDistance / 1000)
                .toFixed(2)} km`
        );

        setText(
            'speed',
            `${(s.maximumSpeed * 3.6)
                .toFixed(1)} km/h`
        );

        setText(
            'flood-area',
            `${(s.floodedArea / 1e6)
                .toFixed(2)} km²`
        );

        setText(
            'current-area',
            `${(s.currentFloodedArea / 1e6)
                .toFixed(2)} km²`
        );

        setText(
            'flood-depth',
            `${s.peakFloodDepth.toFixed(2)} m`
        );

        setText(
            'runup',
            `${s.maximumRunup.toFixed(2)} m`
        );

        setText(
            'inland',
            `${(s.maximumInlandDistance / 1000)
                .toFixed(2)} km`
        );

        setText(
            'depth',
            `${s.impactDepth.toFixed(1)} m`
        );

        setText(
            'impact-energy',
            `${s.impactEnergy.toExponential(3)} J`
        );

        // Reference yield: 15 kilotons TNT, with 4.184e12 J per kiloton.
        // Energy equivalence only; this does not imply equivalent damage.
        const referenceYield = HIROSHIMA_J;
        const formatEquivalent = (energy) => {
            if (!Number.isFinite(energy) || energy < 0) return '--';
            const count = energy / referenceYield;
            return count === 0 ? '0' : count < 0.01
                ? count.toExponential(3)
                : count.toLocaleString('en-US', { maximumFractionDigits: 2 });
        };
        setText('impact-equivalent', formatEquivalent(s.impactEnergy));
        setText('initial-equivalent', formatEquivalent(status.impact?.initialEnergy));

        setText(
            'requested-energy',
            `${s.requestedWaveEnergy
                .toExponential(3)} J`
        );

        setText(
            'energy',
            `${s.initialWaveEnergy
                .toExponential(3)} J`
        );

        setText(
            'radius',
            `${(s.sourceRadius / 1000)
                .toFixed(2)} km`
        );

        setText(
            'dt',
            `${s.dt.toFixed(3)} s`
        );

        setText(
            'grid',
            s.gridCells.toLocaleString()
        );

        setText(
            'actual-speed',
            `${status.effectiveSpeed.toFixed(1)}x`
        );

        const dashboard=status.impact?.dashboard??{};
        for(const key of ['buildingsDamaged','buildingsDestroyed','housesDamaged','housesDestroyed','carsDamaged','carsDestroyed','peopleInjured','peopleKilled','wildlifeInjured','wildlifeKilled','people','peopleEvacuated','treesDestroyed'])get(`damage-${key}`).textContent=(dashboard[key]??0).toLocaleString();
        get('damage-total').textContent=((dashboard.buildingsDestroyed??0)+(dashboard.housesDestroyed??0)).toLocaleString();
        const warning = get('tsunami-warning');

       const impact = status.impact;

if (impact) {

    warning.textContent =

        `${impact.type} | Buildings destroyed: ${impact.destroyedBuildings ?? 0} | ` +

        `Estimated crater diameter: ` +

        `${(impact.craterDiameter / 1000)
            .toFixed(2)} km | ` +

        `Estimated crater depth: ` +

        `${impact.craterDepth.toFixed(1)} m | ` +

        `Water overlap: ` +

        `${(impact.waterFraction * 100)
            .toFixed(2)}% | ` +

        `Tsunami source: ` +

        `${impact.generatesTsunami
            ? 'Yes'
            : 'No'}.` + (impact.domainLimited ? ' Large impact: water domain truncates the source; results are approximate.' : '');

} else {

    warning.textContent =
        'Educational impact and tsunami model.';
}
    }

    return {
        show,
        hide,
        update
    };
}

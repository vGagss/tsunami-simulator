
// ============================================
// TSUNAMI SIMULATION INTERFACE
// Build 0.6B
// ============================================

import './tsunamiControls.css';

export function createTsunamiControls(

    tsunami,

    playbackUI,

    impactMap
) {

    const panel = document.createElement('div');

    panel.id = 'tsunami-hud';

    panel.className = 'hidden';

    panel.innerHTML = `

        <div class="tsunami-heading">

            <span>LIVE OCEAN SIMULATION</span>

            <h2>Tsunami Propagation</h2>

        </div>

        <div class="tsunami-readings">

            <div>
                <span>Elapsed Time</span>
                <strong id="tsunami-time">0 s</strong>
            </div>

            <div>
                <span>Maximum Surface Rise</span>
                <strong id="tsunami-height">0 m</strong>
            </div>

            <div>
                <span>Disturbance Distance</span>
                <strong id="tsunami-distance">0 km</strong>
            </div>

            <div>
                <span>Maximum Wave Speed</span>
                <strong id="tsunami-speed">0 km/h</strong>
            </div>

            <div>
                <span>Impact Ocean Depth</span>
                <strong id="tsunami-depth">0 m</strong>
            </div>

            <div>
                <span>Impact Energy</span>
                <strong id="tsunami-impact-energy">0 J</strong>
            </div>

            <div>
                <span>Requested Wave Energy</span>
                <strong id="tsunami-requested-energy">0 J</strong>
            </div>

            <div>
                <span>Modeled Wave Energy</span>
                <strong id="tsunami-energy">0 J</strong>
            </div>

            <div>
                <span>Source Radius</span>
                <strong id="tsunami-radius">0 km</strong>
            </div>

            <div>
                <span>Numerical Time Step</span>
                <strong id="tsunami-dt">0 s</strong>
            </div>

            <div>
                <span>Grid Resolution</span>
                <strong id="tsunami-grid">0</strong>
            </div>

        </div>

        <div id="tsunami-warning"></div>

        <div class="tsunami-legend">

            <span>Wave trough</span>

            <div></div>

            <span>Wave crest</span>

        </div>

    `;

    document.body.appendChild(panel);

    // ========================================
    // PLAYBACK TOOLBAR
    // ========================================

    const toolbar = document.createElement('div');

    toolbar.id = 'tsunami-toolbar';

    toolbar.className = 'hidden';

    toolbar.innerHTML = `

        <button id="tsunami-pause">Pause</button>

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

            Visual Wave Scale

            <select id="tsunami-wave-scale">

                <option value="1">Actual Scale</option>

                <option value="5">5x</option>

                <option value="10">10x</option>

                <option value="25" selected>25x</option>

                <option value="50">50x</option>

                <option value="100">100x</option>

            </select>

        </label>

        <button id="tsunami-overhead">

            Overhead Map

        </button>

        <button id="tsunami-impact-view">

            Impact View

        </button>

        <button id="tsunami-exit">

            Exit Simulation

        </button>

    `;

    document.body.appendChild(toolbar);

    // ========================================
    // SHOW AND HIDE INTERFACE
    // ========================================

    function show() {

        document.getElementById('entry-hud')

            .classList.add('hidden');

        document.getElementById('entry-toolbar')

            .classList.add('hidden');

        panel.classList.remove('hidden');

        toolbar.classList.remove('hidden');

        document.getElementById('tsunami-pause')

            .textContent = 'Pause';

        tsunami.setSpeed(

            Number(

                document.getElementById(

                    'tsunami-playback-speed'

                ).value
            )
        );

        tsunami.setExaggeration(

            Number(

                document.getElementById(

                    'tsunami-wave-scale'

                ).value
            )
        );

        update();
    }

    function hide() {

        panel.classList.add('hidden');

        toolbar.classList.add('hidden');
    }

    // ========================================
    // BUTTON EVENTS
    // ========================================

    document.getElementById('tsunami-pause')

        .addEventListener('click', event => {

            const paused = tsunami.togglePause();

            event.target.textContent = paused

                ? 'Resume'

                : 'Pause';
        });

    document.getElementById('tsunami-playback-speed')

        .addEventListener('change', event => {

            tsunami.setSpeed(

                Number(event.target.value)
            );
        });

    document.getElementById('tsunami-wave-scale')

        .addEventListener('change', event => {

            tsunami.setExaggeration(

                Number(event.target.value)
            );
        });

    document.getElementById('tsunami-overhead')

        .addEventListener(

            'click',

            tsunami.overheadView
        );

    document.getElementById('tsunami-impact-view')

        .addEventListener(

            'click',

            tsunami.impactView
        );

    document.getElementById('tsunami-exit')

        .addEventListener('click', () => {

            tsunami.stop();

            hide();

            playbackUI.hide();

            impactMap.marker.visible = true;
        });

    // ========================================
    // UPDATE SCIENTIFIC READINGS
    // ========================================

    function setText(id, value) {

        document.getElementById(id)

            .textContent = value;
    }

    function update() {

        const status = tsunami.getStatus();

        const s = status.stats;

        if (!status.active || !s) return;

        const hours = Math.floor(s.time / 3600);

        const minutes = Math.floor(

            (s.time % 3600) / 60
        );

        const seconds = Math.floor(s.time % 60);

        setText(

            'tsunami-time',

            `${hours}h ${minutes}m ${seconds}s`
        );

        setText(

            'tsunami-height',

            `${s.peakHeight.toFixed(2)} m`
        );

        setText(

            'tsunami-distance',

            `${(s.maximumDistance / 1000).toFixed(2)} km`
        );

        setText(

            'tsunami-speed',

            `${(s.maximumSpeed * 3.6).toFixed(1)} km/h`
        );

        setText(

            'tsunami-depth',

            `${s.impactDepth.toFixed(1)} m`
        );

        setText(

            'tsunami-impact-energy',

            `${s.impactEnergy.toExponential(3)} J`
        );

        setText(

            'tsunami-requested-energy',

            `${s.requestedWaveEnergy.toExponential(3)} J`
        );

        setText(

            'tsunami-energy',

            `${s.initialWaveEnergy.toExponential(3)} J`
        );

        setText(

            'tsunami-radius',

            `${(s.sourceRadius / 1000).toFixed(2)} km`
        );

        setText(

            'tsunami-dt',

            `${s.dt.toFixed(3)} s`
        );

        setText(

            'tsunami-grid',

            s.gridCells.toLocaleString()
        );

        const warning = document.getElementById(

            'tsunami-warning'
        );

        warning.textContent = s.energyLimited

            ? 'Source energy reduced to respect the linear wave approximation.'

            : 'Educational shallow-water model. Inland flooding is not enabled.';

        warning.textContent +=

            ` Visual height scale: ${status.verticalExaggeration}x.`;
    }

    return {

        show,

        hide,

        update
    };
}

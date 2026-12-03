import { HIROSHIMA_J, hiroshimaEquivalent, entryEnergyLoss } from '../physics/energyEquivalent.js';

// ============================================
// ASTEROID SIMULATION CONTROLS AND LIVE HUD
// Build 0.5
// ============================================

import './playbackControls.css';

export function createPlaybackControls(

    playback,

    impactMap,

    scienceControls
) {

    // ========================================
    // 1. LAUNCH BUTTON
    // ========================================

    const launchButton = document.createElement(

        'button'
    );

    launchButton.id = 'launch-asteroid';

    launchButton.textContent = 'Launch Asteroid';

    document.querySelector('.world-controls')

        .prepend(launchButton);

    // ========================================
    // 2. LIVE SIMULATION HUD
    // ========================================

    const hud = document.createElement('div');

    hud.id = 'entry-hud';

    hud.className = 'hidden';

    hud.innerHTML = `

        <div class="entry-heading">

            <span>LIVE SIMULATION</span>

            <h2 id="entry-status">
                Atmospheric Entry
            </h2>

        </div>

        <div class="entry-progress">

            <div id="entry-progress-fill"></div>

        </div>

        <div class="entry-data">

            <div>
                <span>Elapsed Time</span>
                <strong id="live-time">0 s</strong>
            </div>

            <div>
                <span>Altitude Above Target</span>
                <strong id="live-altitude">0 km</strong>
            </div>

            <div>
                <span>Velocity</span>
                <strong id="live-velocity">0 km/s</strong>
            </div>

            <div>
                <span>Remaining Mass</span>
                <strong id="live-mass">0 kg</strong>
            </div>

            <div>
                <span>Kinetic Energy</span>
                <strong id="live-energy">0 J</strong>
            </div>

            <div>
                <span>Dynamic Pressure</span>
                <strong id="live-pressure">0 Pa</strong>
            </div>

        </div>

        <div class="entry-mass-container">

            <span>Remaining Mass</span>

            <strong id="live-mass-percent">100%</strong>

        </div>

        <div class="entry-progress">

            <div id="entry-mass-fill"></div>

        </div>

        <div id="entry-outcome"></div>

    `;

    document.body.appendChild(hud);

    // ========================================
    // 3. PLAYBACK TOOLBAR
    // ========================================

    const toolbar = document.createElement('div');

    toolbar.id = 'entry-toolbar';

    toolbar.className = 'hidden';

    toolbar.innerHTML = `

        <button id="pause-entry">Pause</button>

        <button id="restart-entry">Restart</button>

        <label>

            Playback Speed

            <select id="entry-speed">

                <option value="0.1">0.1x</option>
                <option value="0.25">0.25x</option>
                <option value="0.5" selected>0.5x</option>
                <option value="1">1x</option>
                <option value="2">2x</option>
                <option value="5">5x</option>
                <option value="10">10x</option>

            </select>

        </label>

        <label>

            Camera

            <select id="entry-camera">

                <option value="tracking">
                    Asteroid Tracking
                </option>

                <option value="cinematic">
                    Cinematic
                </option>

                <option value="free">
                    Free Camera
                </option>

            </select>

        </label>

        <button id="exit-entry">
            Exit Simulation
        </button>

    `;

    document.body.appendChild(toolbar);

    const simulationUI =

        document.getElementById('simulation-ui');

    function show() {

        hud.classList.remove('hidden');

        toolbar.classList.remove('hidden');

        simulationUI.classList.add('hidden');
    }

    function hide() {

        hud.classList.add('hidden');

        toolbar.classList.add('hidden');

        simulationUI.classList.remove('hidden');
    }

    // ========================================
    // 4. BUTTON EVENTS
    // ========================================

    function launch() {

        impactMap.close();

        scienceControls.close();

        impactMap.marker.visible = false;

        playback.start();

        playback.setSpeed(

            Number(

                document.getElementById(

                    'entry-speed'

                ).value
            )
        );

        document.getElementById('entry-camera')

            .value = 'tracking';

        document.getElementById('pause-entry')

            .textContent = 'Pause';

        document.getElementById('pause-entry')

            .disabled = false;

        show();

        update();
    }

    launchButton.addEventListener(

        'click',

        launch
    );

    document.getElementById('pause-entry')

        .addEventListener('click', event => {

            const paused = playback.togglePause();

            event.target.textContent = paused

                ? 'Resume'

                : 'Pause';
        });

    document.getElementById('restart-entry')

        .addEventListener('click', launch);

    document.getElementById('entry-speed')

        .addEventListener('change', event => {

            playback.setSpeed(

                Number(event.target.value)
            );
        });

    document.getElementById('entry-camera')

        .addEventListener('change', event => {

            playback.setCameraMode(

                event.target.value
            );
        });

    document.getElementById('exit-entry')

        .addEventListener('click', () => {

            playback.stop();

            impactMap.marker.visible = true;

            hide();
        });

    // ========================================
    // 5. LIVE SCIENTIFIC READINGS
    // ========================================

    function setText(id, text) {

        document.getElementById(id)

            .textContent = text;
    }

    function update() {

        const status = playback.getStatus();

        if (!status.active) return;

        const s = status.currentState;

        const r = status.result;

        if (!s || !r) return;

        const massPercent =

            s.mass / r.initialMass * 100;

        setText(

            'live-time',

            `${s.time.toFixed(2)} s`
        );

        setText(

            'live-altitude',

            `${(s.altitude / 1000).toFixed(2)} km`
        );

        setText(

            'live-velocity',

            `${(s.velocity / 1000).toFixed(3)} km/s`
        );

        setText(

            'live-mass',

            `${s.mass.toExponential(3)} kg`
        );

        setText(

            'live-energy',

            `${s.energy.toExponential(3)} J`
        );

        setText(

            'live-pressure',

            `${s.dynamicPressure.toExponential(3)} Pa`
        );

        setText(

            'live-mass-percent',

            `${massPercent.toFixed(2)}%`
        );

        const progress = r.duration > 0

            ? Math.min(

                100,

                status.elapsed / r.duration * 100
            )

            : 100;

        document.getElementById(

            'entry-progress-fill'

        ).style.width = `${progress}%`;

        document.getElementById(

            'entry-mass-fill'

        ).style.width = `${massPercent}%`;

        // ====================================
        // 6. SIMULATION OUTCOME
        // ====================================

        if (status.finished) {

            document.getElementById('pause-entry')

                .disabled = true;

            if (r.reachedSurface) {

                setText(

                    'entry-status',

                    'Surface Impact'
                );

                setText(

                    'entry-outcome',

                    `Impact energy: ${
                        r.impactEnergy.toExponential(4)
                    } J | ${
                        r.impactEnergyMegatons.toFixed(4)
                    } Mt TNT | ${hiroshimaEquivalent(r.impactEnergy).toLocaleString('en-US',{maximumFractionDigits:2})} Hiroshima equivalents at impact`
                );
            }

            else if (r.burnedUp) {

                setText(

                    'entry-status',

                    'Atmospheric Burnup'
                );

                setText(

                    'entry-outcome',

                    `Burnup altitude: ${
                        (r.burnupAltitude / 1000)
                            .toFixed(2)
                    } km | Net kinetic energy loss: ${entryEnergyLoss(r).toExponential(3)} J (${hiroshimaEquivalent(entryEnergyLoss(r)).toLocaleString('en-US',{maximumFractionDigits:2})} Hiroshima equivalents; not an airburst yield)`
                );
            }

            else {

                setText(

                    'entry-status',

                    'Calculation Incomplete'
                );

                setText(

                    'entry-outcome',

                    'The numerical solver reached its limit.'
                );
            }
        }

        else if (status.paused) {

            setText(

                'entry-status',

                'Simulation Paused'
            );
        }

        else if (

            r.fragmented &&

            s.altitude <= r.fragmentationAltitude
        ) {

            setText(

                'entry-status',

                'Fragmentation Detected'
            );

            setText('entry-outcome', '');
        }

        else {

            setText(

                'entry-status',

                'Atmospheric Entry'
            );

            setText('entry-outcome', '');
        }
    }

    return {

        update,

        launch,

        hide
    };
}

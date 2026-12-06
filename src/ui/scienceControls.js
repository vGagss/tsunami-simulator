
import { createAsteroidPreview } from './asteroidPreview.js';

// ============================================
// SCIENTIFIC SETTINGS AND RESULTS INTERFACE
// Build 0.4
// ============================================

import katex from 'katex';
import 'katex/dist/katex.min.css';

import {
    simulateAtmosphericEntry
} from '../physics/atmosphericEntry.js';

import './scienceControls.css';

// Asteroid composition presets.
// These are approximate educational model values.

const compositions = {

    rocky: {
        density: 3000,
        strength: 1000000,
        ablationEnergy: 6000000
    },

    metallic: {
        density: 7800,
        strength: 50000000,
        ablationEnergy: 8000000
    },

    icy: {
        density: 900,
        strength: 100000,
        ablationEnergy: 3000000
    }
};

export function createScienceControls(config) {

    // Create the new button inside the existing UI.

    const button = document.createElement('button');

    button.textContent = 'Asteroid & Physics Settings';

    document.querySelector('.world-controls')
        .prepend(button);

    // Create the scientific settings panel.

    const panel = document.createElement('div');

    panel.id = 'science-panel';
    panel.className = 'hidden';

    panel.innerHTML = `

        <div class="science-header">

            <h2>Simulation Configuration</h2>

            <button id="close-science">Close</button>

        </div>

        <div id="science-fields"></div>

        <button id="calculate-entry">
            Calculate Atmospheric Entry
        </button>

        <div id="science-results"></div>
    `;

    document.body.appendChild(panel);

    const fields =
        panel.querySelector('#science-fields');

    createAsteroidPreview(fields, config);

    const results =
        panel.querySelector('#science-results');

    // Open and close the panel.

    button.addEventListener('click', () => {

        panel.classList.remove('hidden');
    });

    panel.querySelector('#close-science')
        .addEventListener('click', () => {

            panel.classList.add('hidden');
        });

    // Create collapsible settings categories.

    function section(title) {

        const element = document.createElement('details');

        element.open = true;

        const summary = document.createElement('summary');

        summary.textContent = title;

        element.appendChild(summary);

        fields.appendChild(element);

        return element;
    }

    // Create an editable numerical variable.

    function numberField(
        parent,
        label,
        object,
        key,
        min,
        max,
        step,
        scale = 1
    ) {

        const row = document.createElement('label');

        row.className = 'science-field';

        const name = document.createElement('span');

        name.textContent = label;

        const input = document.createElement('input');

        input.type = 'number';
        input.min = min;
        input.max = max;
        input.step = step;

        input.value = object[key] / scale;

        input.addEventListener('change', () => {

            const value = Number(input.value);

            if (!Number.isFinite(value)) {

                input.value = object[key] / scale;
                return;
            }

            const clamped = Math.max(
                min,
                Math.min(max, value)
            );

            object[key] = clamped * scale;

            input.value = clamped;
        });

        row.append(name, input);

        parent.appendChild(row);

        return input;
    }

    // Create a physics enable/disable switch.

    function toggle(parent, label, object, key) {

        const row = document.createElement('label');

        row.className = 'science-toggle';

        const input = document.createElement('input');

        input.type = 'checkbox';

        input.checked = object[key];

        input.addEventListener('change', () => {

            object[key] = input.checked;
        });

        row.append(input, label);

        parent.appendChild(row);
    }

    // ========================================
    // ASTEROID SETTINGS
    // ========================================

    const asteroidSection = section('Asteroid Properties');
    const warning = document.createElement('p');
    warning.textContent = 'Extended experimental ranges: extreme inputs are hypothetical; the Newtonian entry and shallow-water models are not validated for these scenarios.';
    asteroidSection.appendChild(warning);

    const composition = document.createElement('select');

    composition.innerHTML = `

        <option value="rocky">Rocky asteroid</option>
        <option value="metallic">Metallic asteroid</option>
        <option value="icy">Icy object</option>
        <option value="custom">Custom composition</option>
    `;

    asteroidSection.appendChild(composition);

    composition.value = config.asteroid.composition ?? 'rocky';

    config.asteroid.composition = composition.value;

    composition.addEventListener('change', () => {

        config.asteroid.composition = composition.value;
    });


    numberField(
        asteroidSection,
        'Diameter (m)',
        config.asteroid,
        'diameter',
        0.01, 10000000, 0.01
    );

    numberField(
        asteroidSection,
        'Entry velocity (km/s)',
        config.asteroid,
        'velocity',
        0.1, 3000, 0.1, 1000
    );

    numberField(
        asteroidSection,
        'Entry angle (degrees)',
        config.asteroid,
        'entryAngle',
        0.1, 90, 0.1
    );

    const densityInput = numberField(
        asteroidSection,
        'Density (kg/m³)',
        config.asteroid,
        'density',
        10, 100000, 10
    );

    const strengthInput = numberField(
        asteroidSection,
        'Material strength (Pa)',
        config.asteroid,
        'materialStrength',
        1, 1000000000000, 1
    );

    const ablationInput = numberField(
        asteroidSection,
        'Ablation energy (J/kg)',
        config.asteroid,
        'ablationEnergy',
        1000, 10000000000, 1000
    );

    composition.addEventListener('change', () => {

        const preset = compositions[composition.value];

        if (!preset) return;

        config.asteroid.density = preset.density;

        config.asteroid.materialStrength =
            preset.strength;

        config.asteroid.ablationEnergy =
            preset.ablationEnergy;

        densityInput.value = preset.density;

        strengthInput.value = preset.strength;

        ablationInput.value = preset.ablationEnergy;
    });

    [
        densityInput,
        strengthInput,
        ablationInput
    ].forEach(input => {

        input.addEventListener('change', () => {

            composition.value = 'custom';
            config.asteroid.composition = 'custom';
        });
    });

    numberField(
        asteroidSection,
        'Drag coefficient',
        config.asteroid,
        'dragCoefficient',
        0, 10, 0.01
    );

    numberField(
        asteroidSection,
        'Heat transfer coefficient',
        config.asteroid,
        'heatTransferCoefficient',
        0, 1, 0.01
    );

    toggle(
        asteroidSection,
        'Enable ablation',
        config.asteroid,
        'ablationEnabled'
    );

    toggle(
        asteroidSection,
        'Enable fragmentation',
        config.asteroid,
        'fragmentationEnabled'
    );

    // ========================================
    // PLANET AND ATMOSPHERE
    // ========================================

    const planetSection = section(
        'Planet & Atmosphere'
    );

    numberField(
        planetSection,
        'Surface gravity (m/s²)',
        config.planet,
        'gravity',
        0.01, 100, 0.01
    );

    numberField(
        planetSection,
        'Planet radius (km)',
        config.planet,
        'radius',
        100, 1000000, 1, 1000
    );

    numberField(
        planetSection,
        'Atmospheric density (kg/m³)',
        config.planet,
        'atmosphereDensity',
        0, 100, 0.001
    );

    numberField(
        planetSection,
        'Scale height (km)',
        config.planet,
        'scaleHeight',
        0.1, 1000, 0.1, 1000
    );

    numberField(
        planetSection,
        'Entry altitude (km)',
        config.planet,
        'entryAltitude',
        1, 10000, 1, 1000
    );

    toggle(
        planetSection,
        'Enable atmosphere',
        config.planet,
        'atmosphereEnabled'
    );

    // ========================================
    // OCEAN SETTINGS
    // ========================================

    const oceanSection = section('Ocean Properties');

    numberField(
        oceanSection,
        'Ocean depth (m)',
        config.ocean,
        'depth',
        1, 100000, 1
    );

    numberField(
        oceanSection,
        'Water density (kg/m³)',
        config.ocean,
        'density',
        100, 10000, 1
    );

    numberField(
        oceanSection,
        'Wave energy efficiency',
        config.ocean,
        'waveEnergyEfficiency',
        0, 1, 0.001
    );

    // ========================================
    // MATHEMATICAL EQUATION RENDERER
    // ========================================

    function equation(expression) {

        const container = document.createElement('div');

        container.className = 'science-equation';

        katex.render(expression, container, {

            displayMode: true,
            throwOnError: false
        });

        results.appendChild(container);
    }

    function heading(text) {

        const element = document.createElement('h3');

        element.textContent = text;

        results.appendChild(element);
    }

    function paragraph(text) {

        const element = document.createElement('p');

        element.textContent = text;

        results.appendChild(element);
    }

    function scientific(value) {

        const [coefficient, exponent] =
            value.toExponential(3).split('e');

        return `${coefficient}\\times10^{${Number(exponent)}}`;
    }

    function statistic(label, value) {

        const row = document.createElement('div');

        row.className = 'science-stat';

        const name = document.createElement('span');

        name.textContent = label;

        const amount = document.createElement('strong');

        amount.textContent = value;

        row.append(name, amount);

        results.appendChild(row);
    }

    // Store the latest result for future 3D animation.

    let latestResult = null;

    // ========================================
    // RUN THE ATMOSPHERIC ENTRY SOLVER
    // ========================================

    panel.querySelector('#calculate-entry')
        .addEventListener('click', () => {

            results.replaceChildren();

            latestResult = simulateAtmosphericEntry(config);

            const r = latestResult;
            const a = config.asteroid;
            const p = config.planet;

            heading('Atmospheric Entry Results');

            if (r.burnedUp) {

                paragraph(
                    'The asteroid reached the modeled ' +
                    'burnup threshold before impact.'
                );

                statistic(
                    'Burnup altitude',
                    `${(r.burnupAltitude / 1000).toFixed(2)} km`
                );
            }

            else if (r.reachedSurface) {

                paragraph(
                    'The asteroid survived atmospheric entry.'
                );
            }

            else {

                paragraph(
                    'The numerical simulation stopped before ' +
                    'reaching the surface or burnup threshold.'
                );
            }

            statistic(
                'Initial mass',
                `${r.initialMass.toExponential(4)} kg`
            );

            statistic(
                'Remaining mass',
                `${r.finalMass.toExponential(4)} kg`
            );

            statistic(
                'Mass lost',
                `${r.massLostPercent.toFixed(3)}%`
            );

            statistic(
                'Final velocity',
                `${(r.finalVelocity / 1000).toFixed(3)} km/s`
            );

            statistic(
                'Entry duration',
                `${r.duration.toFixed(2)} seconds`
            );

            statistic(
                'Horizontal travel',
                `${(r.horizontalDistance / 1000).toFixed(2)} km`
            );

            statistic(
                'Initial kinetic energy',
                `${r.initialEnergy.toExponential(4)} J`
            );

            statistic(
                'Surface impact energy',
                `${r.impactEnergy.toExponential(4)} J`
            );

            statistic(
                'TNT equivalent',
                `${r.impactEnergyMegatons.toFixed(5)} Mt`
            );

            statistic(
                'Fragmentation',
                r.fragmented ? 'Detected' : 'Not detected'
            );

            if (r.fragmented) {

                statistic(
                    'Fragmentation altitude',
                    `${(r.fragmentationAltitude / 1000).toFixed(2)} km`
                );
            }

            // ====================================
            // SHOW MATHEMATICAL WORK
            // ====================================

            heading('1. Asteroid Volume');

            equation(
                String.raw`V=\frac{4}{3}\pi r^3`
            );

            equation(
                `V=\\frac{4}{3}\\pi(${a.diameter / 2})^3`
            );

            equation(
                `V=${scientific(r.initialMass / a.density)}
                \\ \\mathrm{m^3}`
            );

            heading('2. Asteroid Mass');

            equation(
                String.raw`m=\rho V`
            );

            equation(
                `m=(${a.density})
                (${scientific(r.initialMass / a.density)})`
            );

            equation(
                `m=${scientific(r.initialMass)}
                \\ \\mathrm{kg}`
            );

            heading('3. Initial Kinetic Energy');

            equation(
                String.raw`W=\int\vec{F}\cdot d\vec{r}`
            );

            equation(
                String.raw`E_k=\int mv\,dv`
            );

            equation(
                String.raw`E_k=\frac{1}{2}mv^2`
            );

            equation(
                `E_k=\\frac12
                (${scientific(r.initialMass)})
                (${a.velocity})^2`
            );

            equation(
                `E_k=${scientific(r.initialEnergy)}
                \\ \\mathrm{J}`
            );

            heading('4. Atmospheric Density');

            equation(
                String.raw`\rho(h)=\rho_0e^{-h/H}`
            );

            const rhoEntry = p.atmosphereEnabled
                ? p.atmosphereDensity *
                    Math.exp(
                        -p.entryAltitude / p.scaleHeight
                    )
                : 0;

            if (p.atmosphereEnabled) {

                equation(
                    `\\rho(${p.entryAltitude})=
                    ${p.atmosphereDensity}
                    e^{-${p.entryAltitude}/${p.scaleHeight}}`
                );
            }

            equation(
                `\\rho=${scientific(rhoEntry)}
                \\ \\mathrm{kg/m^3}`
            );

            heading('5. Atmospheric Drag');

            equation(
                String.raw`F_D=\frac12C_D\rho Av^2`
            );

            equation(
                String.raw`A=\pi r^2`
            );

            equation(
                `A=\\pi(${a.diameter / 2})^2`
            );

            const area = Math.PI *
                (a.diameter / 2) ** 2;

            const entryDrag =
                0.5 *
                a.dragCoefficient *
                rhoEntry *
                area *
                a.velocity ** 2;

            equation(
                `F_D=${scientific(entryDrag)}
                \\ \\mathrm{N}`
            );

            heading('6. Equation of Motion');

            equation(
                String.raw`F=m\ddot{x}`
            );

            equation(
                String.raw`\ddot{x}=\frac{F}{m}`
            );

            equation(
                String.raw`\vec{v}_{n+1}
                =\vec{v}_n+\vec{a}_n\Delta t`
            );

            equation(
                String.raw`\vec{x}_{n+1}
                =\vec{x}_n+\vec{v}_{n+1}\Delta t`
            );

            heading('7. Ablation');

            equation(
                String.raw`\frac{dm}{dt}
                =-\frac{C_h\rho Av^3}{2Q}`
            );

            equation(
                String.raw`m_{n+1}
                =m_n+\frac{dm}{dt}\Delta t`
            );

            equation(
                `m_{\\mathrm{lost}}=
                ${scientific(r.massLost)}
                \\ \\mathrm{kg}`
            );

            heading('8. Surface Impact Energy');

            if (r.reachedSurface) {

                equation(
                    `E_f=\\frac12
                    (${scientific(r.finalMass)})
                    (${r.finalVelocity.toFixed(2)})^2`
                );
            }

            equation(
                `E_{\\mathrm{impact}}=
                ${scientific(r.impactEnergy)}
                \\ \\mathrm{J}`
            );

            heading('Model Limitations');

            paragraph(
                'Educational numerical model using a spherical ' +
                'asteroid, exponential atmosphere, simplified ' +
                'fragmentation and approximate ablation. ' +
                'Atmospheric curvature, individual fragments ' +
                'and airburst blast effects are not yet modeled.'
            );
        });

    return {

        getResult: () => latestResult,

        close: () => panel.classList.add('hidden'),

        open: () => panel.classList.remove('hidden')
    };
}

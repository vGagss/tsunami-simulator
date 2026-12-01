
## Build 0.4 - Atmospheric Entry Physics

### Implemented
- Scientific configuration interface.
- Rocky, metallic, icy and custom composition presets.
- Adjustable asteroid diameter, velocity and entry angle.
- Adjustable planetary gravity and atmospheric properties.
- Spherical asteroid volume and mass calculations.
- Kinetic energy calculations.
- Exponential atmospheric density model.
- Atmospheric drag and gravitational acceleration.
- Adaptive numerical time stepping.
- Atmospheric ablation and mass loss.
- Simplified fragmentation threshold.
- Atmospheric burnup detection.
- Surface impact energy calculations.
- Trajectory history for future animation.
- KaTeX mathematical equation rendering.
- Enlarged overhead impact location indicator.

### Design Decisions
- Scientific calculations use SI units.
- Visual world coordinates use kilometers.
- Asteroid marker is exaggerated for map visibility.
- Fragmentation increases effective cross-sectional area.
- Atmospheric entry is calculated before animation.

### Limitations
- Educational atmospheric entry model.
- Simplified spherical asteroid geometry.
- Individual fragments are not simulated.
- Airburst blast effects are not implemented.
- Ocean settings are not yet connected to world regeneration.
- Tsunami propagation is not implemented.
- Runtime testing and numerical validation are pending.

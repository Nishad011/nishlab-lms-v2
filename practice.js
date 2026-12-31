// Quizzes for the lectures that had none, and the weekly challenges. Numbers were worked out from the formulas shown.
(() => {
  const Q = {
    L5: { title: 'Heat through walls', src: ['Biot number and heat resistance, Wikipedia', 'https://en.wikipedia.org/wiki/Biot_number'], qs: [
      ['Wall layers in series. How do you get the total thermal resistance?', ['Multiply them', 'Add them', 'Take the largest', 'Take the average'], 1, 'Like resistors in series: R = 1/h1 + L1/k1 + L2/k2 + 1/h2.'],
      ['Conduction resistance per m2 of a 50 mm layer with k = 0.1 W/m.K', ['0.05', '0.5', '5', '2'], 1, 'L/k = 0.05/0.1 = 0.5 m2K/W.'],
      ['Gas 900 C, ambient 30 C, total R = 0.72 m2K/W. Heat flux?', ['626 W/m2', '870 W/m2', '1208 W/m2', '1250 W/m2'], 2, '(900 - 30)/0.72 = 1208 W/m2.'],
      ['In steady state, the heat flux through each layer is', ['larger in the hot layer', 'the same', 'zero in the insulation', 'larger in the thick layer'], 1, 'No heat is stored, so what enters a layer must leave it.'],
      ['Which layer has the largest temperature drop?', ['The one with the largest resistance', 'The thinnest one', 'The one with the highest k', 'Always the first one'], 0, 'Drop = q x R, and q is the same in every layer.']] },
    L8: { title: 'Steady and transient thermal', src: ['Lumped capacitance method, BYU', 'https://www.et.byu.edu/~vps/ME340/TABLES/5.1.pdf'], qs: [
      ['Which properties matter only in a transient thermal run?', ['Conductivity', 'Density and specific heat', 'Film coefficient', 'Emissivity'], 1, 'They store heat. Steady state needs only conductivity.'],
      ['Biot number compares', ['conduction resistance inside with convection resistance outside', 'inertia with viscosity', 'stress with strain', 'mass with stiffness'], 0, 'Bi = h Lc / k.'],
      ['The lumped (single temperature) method is normally accepted when', ['Bi is below 0.1', 'Bi is above 10', 'Bi equals 1', 'k is very small'], 0, 'Inside resistance is then small, so the body is nearly at one temperature.'],
      ['Steel ball, 20 mm diameter: density 7850, c = 480, h = 100 (SI). Time constant?', ['12.6 s', '126 s', '377 s', '1256 s'], 1, 'Lc = V/A = d/6 = 3.33 mm. rho c Lc / h = 126 s.'],
      ['A transient run is held at constant loads for a long time. The result', ['keeps rising', 'tends to the steady-state result', 'returns to the start', 'has no limit'], 1, 'That is a good check of your transient model.']] },
    L10: { title: 'Joints and mechanisms', src: ['Rigid Dynamics Analysis, Ansys Help', 'https://ansyshelp.ansys.com/public/Views/Secured/corp/v242/en/wb_sim/ds_rigid_transient_mechanical_analysis_type.html'], qs: [
      ['A rigid dynamics run does not give you', ['joint forces', 'velocity', 'stress in the rigid parts', 'acceleration'], 2, 'Rigid parts do not deform, so they have no stress or strain result.'],
      ['How many relative motions does a revolute joint allow?', ['1 rotation', '1 translation', '3 rotations', '2 rotations'], 0, 'It blocks the other two rotations and all three translations.'],
      ['Which material property does a rigid body need?', ['Young\'s modulus', 'Density', 'Yield strength', 'Conductivity'], 1, 'Density gives mass and inertia.'],
      ['Slider-crank with crank radius 100 mm. Stroke?', ['100 mm', '150 mm', '200 mm', '300 mm'], 2, 'Stroke = 2r.'],
      ['r = 100 mm, rod 300 mm, 100 rad/s. Peak piston acceleration?', ['667 m/s2', '1000 m/s2', '1333 m/s2', '3000 m/s2'], 2, 'r w2 (1 + r/L) = 0.1 x 10 000 x 1.333, at top dead centre.']] },
    L12: { title: 'Pipe flow', src: ['Pipe flow reading, Purdue University', 'https://engineering.purdue.edu/~wassgren/teaching/ME30800/NotesAndReading/PipeFlows_Losses_Reading.pdf'], qs: [
      ['Reynolds number compares', ['inertia with viscous forces', 'pressure with gravity', 'heat with work', 'drag with lift'], 0, 'Re = rho V D / mu.'],
      ['Flow in a round pipe is normally laminar below Re of about', ['230', '2300', '23 000', '230 000'], 1, 'Between about 2300 and 4000 it is in transition.'],
      ['Darcy friction factor for laminar pipe flow', ['64/Re', '16/Re2', '0.316/Re', '1/Re'], 0, 'It does not depend on roughness in laminar flow.'],
      ['Fully developed laminar flow: the centreline speed is', ['equal to the mean', '1.5 x the mean', '2 x the mean', '4 x the mean'], 2, 'The profile is a parabola.'],
      ['f = 0.0212, L = 2 m, D = 50 mm, water at 1 m/s. Pressure drop?', ['42 Pa', '423 Pa', '848 Pa', '4230 Pa'], 1, 'f (L/D) rho V2/2 = 0.0212 x 40 x 499 = 423 Pa.']] },
    L13: { title: 'Turbine blade flow', src: ['Turbine cascade incidence tests, NASA', 'https://ntrs.nasa.gov/api/citations/20140002786/downloads/20140002786.pdf'], qs: [
      ['Why use periodic boundaries for a blade row?', ['To model one passage in place of all blades', 'To make the flow laminar', 'To remove the wall', 'To add heat'], 0, 'Every passage repeats, so one is enough.'],
      ['Incidence angle is the difference between', ['inlet and outlet pressure', 'the flow angle and the blade design angle at the inlet', 'chord and span', 'hub and tip speed'], 1, 'Zero incidence means the flow meets the blade as designed.'],
      ['Dynamic pressure of air (1.225 kg/m3) at 100 m/s', ['61 Pa', '612 Pa', '6125 Pa', '12 250 Pa'], 2, '0.5 x 1.225 x 100 x 100 = 6125 Pa.'],
      ['In low-speed flow, Cp at the stagnation point is', ['-1', '0', '0.5', '1'], 3, 'The flow stops, so all dynamic pressure becomes static pressure.'],
      ['A total pressure loss coefficient below zero most likely means', ['a very good blade', 'a mistake in setup or averaging', 'supersonic flow', 'heat transfer'], 1, 'Friction can only lower total pressure in a fixed, adiabatic blade row.']] },
    L14: { title: 'Battery cooling', src: ['Modeling heat transfer, Ansys Fluent guide', 'https://ansyshelp.ansys.com/public/Views/Secured/corp/v242/en/flu_ug/flu_ug_sec_hxfer.html'], qs: [
      ['Conjugate heat transfer solves', ['only the solid', 'only the fluid', 'conduction in solids and convection in fluid together', 'radiation only'], 2, 'The solid and fluid share the wall temperature and heat flux.'],
      ['Which equation must be switched on in Fluent for this case?', ['Energy', 'Species', 'Acoustics', 'Multiphase'], 0, 'Without it there is no temperature result.'],
      ['Cell: 18 mm diameter, 65 mm long, 2 W. Volumetric source?', ['1.21e3 W/m3', '1.21e4 W/m3', '1.21e5 W/m3', '1.21e6 W/m3'], 2, 'Volume = 1.654e-5 m3, so 2/1.654e-5 = 1.21e5 W/m3.'],
      ['8 W goes into 0.00245 kg/s of air, cp = 1005. Temperature rise?', ['0.33 K', '3.25 K', '8 K', '32.5 K'], 1, 'Q / (m cp) = 8/2.462 = 3.25 K.'],
      ['Air speed is halved, same heat. The air temperature rise', ['halves', 'stays the same', 'doubles', 'becomes four times'], 2, 'Half the mass flow carries the same heat.']] },
    L15: { title: 'Lift and drag of an aerofoil', src: ['Lift coefficient, NASA', 'https://www.nasa.gov/aeronautics/aeronautics-stem/bga/lift-coefficient/'], qs: [
      ['Lift coefficient is lift divided by', ['speed x area', 'dynamic pressure x area', 'weight', 'drag x area'], 1, 'Cl = L / (q A), with q = rho V2 / 2.'],
      ['A symmetric aerofoil at 0 degrees gives Cl of', ['0', '0.11', '0.5', '1'], 0, 'Top and bottom flow are the same. NACA 0012 is symmetric.'],
      ['Thin aerofoil theory: Cl at 5 degrees', ['0.11', '0.27', '0.55', '1.10'], 2, '2 x pi x 0.0873 rad = 0.55.'],
      ['Stall happens when', ['speed is too high', 'flow separates from the upper surface at a high angle', 'drag is zero', 'the chord is long'], 1, 'Lift then drops and drag rises.'],
      ['q = 1531 Pa, chord 1 m, depth 1 m, Cl = 0.55. Lift?', ['278 N', '842 N', '1531 N', '2784 N'], 1, '0.55 x 1531 x 1 = 842 N.']] },
    L16: { title: 'Car aerodynamics', src: ['Ahmed body study, COMSOL', 'https://www.comsol.com/blogs/studying-the-airflow-over-a-car-using-an-ahmed-body/'], qs: [
      ['What is the Ahmed body?', ['A race car', 'A simple car-like shape used to test simulations', 'A turbulence model', 'A mesh type'], 1, 'It has published wind tunnel data to compare with.'],
      ['Speed is doubled and Cd stays the same. Drag force becomes', ['2 x', '3 x', '4 x', '8 x'], 2, 'Drag depends on speed squared.'],
      ['Most of the drag of a car-like body comes from', ['skin friction', 'pressure difference between front and wake', 'gravity', 'heat'], 1, 'The low pressure in the wake pulls the body back.'],
      ['Cd = 0.285, area 0.112 m2, q = 980 Pa. Drag?', ['3.1 N', '31 N', '110 N', '279 N'], 1, '0.285 x 0.112 x 980 = 31.3 N.'],
      ['Cd keeps going up and down during the run. What do you report?', ['The last value', 'The highest value', 'The average over a steady window of iterations', 'The first value'], 2, 'State the window that you averaged over.']] },
    L17: { title: 'Planning your project', src: ['Grid convergence tutorial, NASA', 'https://www.grc.nasa.gov/www/wind/valid/tutorial/spatconv.html'], qs: [
      ['Mesh convergence study: how many meshes does your project need?', ['1', '2', '3', '10'], 2, 'Coarse, medium and fine, as in the project rules.'],
      ['What should change between the runs of a convergence study?', ['Only the mesh', 'Mesh and loads', 'Mesh and material', 'Everything'], 0, 'Then any change in the result comes from the mesh.'],
      ['Fine mesh gives 102 MPa and medium gives 100 MPa. Change?', ['0.2%', '2%', '5%', '20%'], 1, '(102 - 100)/102 = 2%.'],
      ['The stress at a sharp inner corner keeps rising with a finer mesh. Why?', ['The solver is broken', 'It is a singular point of the ideal geometry', 'The load is too small', 'The material is wrong'], 1, 'Add the real fillet, or read stress away from the corner.'],
      ['Why remove small features before meshing?', ['To hide errors', 'They cost many elements and do not change the key result', 'To raise the stress', 'To change the load'], 1, 'List every feature that you removed in the report.']] },
    L18: { title: 'Report and viva', src: ['Verification and validation guidelines, NASA', 'https://www.grc.nasa.gov/WWW/wind/valid/document.html'], qs: [
      ['Validation compares your result with', ['a finer mesh', 'a real test or published measurement', 'another student\'s mesh', 'the solver log'], 1, 'Verification checks the maths. Validation checks the real world.'],
      ['First check after a structural run', ['The colour of the plot', 'Reactions balance the applied loads', 'The file size', 'The run time'], 1, 'If they do not match, a load or support is wrong.'],
      ['Hand calculation 60 MPa, ANSYS 61.5 MPa. Difference?', ['0.25%', '2.5%', '5%', '15%'], 1, '1.5/60 = 2.5%, inside the 5% project limit.'],
      ['Every result picture in the report needs', ['a caption, units and a legend', 'a border', 'a logo', 'your signature'], 0, 'A plot without units cannot be checked.'],
      ['The viva asks about a limit of your model. Best answer?', ['There are none', 'Say what is not included and how it could change the result', 'Change the topic', 'Blame the software'], 1, 'Knowing the limits shows that you understand the model.']] }
  };
  const P = window.NL_ANSYS_PLAN;
  // Spread the right answers over the four places.
  for (const k in Q) Q[k].qs.forEach((q, i) => { const to = (i * 3 + +k.slice(1)) % 4, o = q[1]; [o[q[2]], o[to]] = [o[to], o[q[2]]]; q[2] = to; });
  for (const k in Q) { P.quiz[k] = Q[k]; P.days[+k.slice(1) - 1].tasks.push({ id: k, t: 'quiz', ref: k, label: 'Quiz: ' + Q[k].title }); }

  // One challenge for every 3 classes. tol is the allowed error of the answer.
  window.NL_CHALLENGES = [
    { w: 1, title: 'Make the beam stiffer', ask: 'What is the smallest section height that keeps the tip deflection at 1 mm?', given: 'Steel cantilever, 1000 mm long, section width 50 mm, E = 200 000 MPa, 5000 N at the free end.', ans: 126, unit: 'mm', tol: .02, how: 'I = F L3 / (3 E x 1 mm) = 8.33e6 mm4. h = (12 I / b)^(1/3) = 126 mm.' },
    { w: 2, title: 'Keep the wall safe to touch', ask: 'How thick must the insulation be to keep the outer face at 60 C?', given: 'Gas 900 C with h = 50. Brick 100 mm, k = 1.0. Insulation k = 0.1. Ambient 30 C with h = 10. SI units.', ans: 268, unit: 'mm', tol: .02, how: 'q = 10 x (60 - 30) = 300 W/m2. Resistance from gas to outer face = 840/300 = 2.8. Insulation = (2.8 - 0.02 - 0.1) x 0.1 = 0.268 m.' },
    { w: 3, title: 'Find the peak stress at the hole', ask: 'What is the highest stress at the edge of the hole?', given: 'Steel plate, 100 mm wide and 10 mm thick, with a 20 mm hole at the centre. Pulled by 80 kN.', ans: 251, unit: 'MPa', tol: .03, pic: 'plate', src: ['Finite width correction (Heywood), PolyU', 'https://www.polyu.edu.hk/aae/AAEVirtualLab/modules/fatigue-crack-growth/stress-concentration.html'], how: 'Net stress = 80 000 / (80 x 10) = 100 MPa. Kt = 2 + (1 - 20/100)^3 = 2.51. Peak = 251 MPa.' },
    { w: 4, title: 'Tune the steel strip', ask: 'What is the first natural frequency?', given: 'Steel strip fixed at one end, 300 mm long, 20 mm wide, 10 mm thick, bending in the thin direction. E = 200 GPa, density 7850 kg/m3.', ans: 90.6, unit: 'Hz', tol: .02, how: 'f = (1.875^2 / 2 pi) sqrt(E I / (rho A L^4)) = 90.6 Hz.' },
    { w: 5, title: 'Size the pump', ask: 'What is the pressure drop in the pipe?', given: 'Water (998.2 kg/m3, 0.001003 Pa.s), smooth pipe, 40 mm diameter, 10 m long, 1.5 m/s.', ans: 5.68, unit: 'kPa', tol: .04, how: 'Re = 59 700. Blasius f = 0.316 / Re^0.25 = 0.0202. Drop = f (L/D) rho V2 / 2 = 5.68 kPa.' },
    { w: 6, title: 'Power to push the air', ask: 'How much power goes into air drag?', given: 'Car at 100 km/h, Cd = 0.30, frontal area 2.2 m2, air 1.225 kg/m3.', ans: 8.66, unit: 'kW', tol: .02, how: 'Drag = 0.5 x 1.225 x 27.78^2 x 0.30 x 2.2 = 312 N. Power = 312 x 27.78 = 8.66 kW.' }
  ];
})();

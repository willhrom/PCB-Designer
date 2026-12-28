/* Viaduct – "Learn by building": seven projects, checked live against the open design.
   A project lists its parts, which pins share a net, and what the board needs. Everything else
   (checklists, hints, "do it for me", the finished example) is worked out from that. */
(function (G) {
'use strict';
const P = G.PCB, SYM2 = /^(R|C|SW|F|L|FB|kPolyfuse)$/;
const E8 = '0805', L8 = 'LED-0805';
P.COURSE = [
{ id: 'led', t: 'Power light', lv: 'First steps', goal: 'A tiny board with one LED that lights when you give it 5 V.', learn: ['How current flows in a loop', 'Why an LED needs a resistor', 'The whole path from drawing to finished board'], size: [30, 20],
  parts: { J1: ['H1x2', -12, 0, { val: '5V IN' }], R1: ['R', 2, -1, { val: '330', fp: E8 }], D1: ['LED', 14, -1, { val: 'Red', fp: L8 }] },
  steps: [
    { t: 'Place a 2-pin header', place: ['J1'], why: 'Every circuit starts with somewhere for power to come in. A header is a row of metal pins you can clip wires to.', card: 'schematic' },
    { t: 'Place a resistor and set it to 330', place: ['R1'], val: ['R1'], fp: ['R1'], why: 'A resistor holds current back. After placing it, click it. On the right, type 330 in Value and pick 0805 as the Footprint.', more: 'Footprint means the copper pads the part is soldered to. 0805 is 2 mm long: small, but easy to solder by hand. The schematic does not care about size, but the board does.', card: 'sizes' },
    { t: 'Place an LED', place: ['D1'], why: 'An LED only works one way round. The flat side of its triangle is +, and the line at the tip is −.', more: 'Current enters the wide end of the arrow and leaves at the line. The symbol points the way the current flows.', card: 'way' },
    { t: 'Bring in the power', net: { '+5V': ['J1.1'], GND: ['J1.2'] }, why: 'Pin 1 will be +5 V. Pin 2 is ground, the way back. Labels give these wires names, and everything with the same name is joined.', card: 'ground' },
    { t: 'Wire the resistor to the LED', net: { '+5V': ['R1.1'], LED_A: ['R1.2', 'D1.2'] }, why: 'Drag from pin to pin. Power goes through the resistor first, then into the LED.', more: 'A red LED always keeps about 1.9 V for itself. The other 3.1 V falls across the resistor: 3.1 V ÷ 330 Ω = 0.0094 A, or 9.4 mA. The app may show a slightly different figure, because an LED’s voltage shifts a little with its current. Without the resistor nothing would limit the current, and the LED would burn out in a blink.', card: 'r-led' },
    { t: 'Close the loop', net: { GND: ['D1.1'] }, why: 'Current only flows in a complete circle. Ground the − side of the LED so it can return.', card: 'ground' }],
  say: c => { const i = (c.el?.supplies || []).find(s => s.v === 5)?.i; return i ? `Your LED will get about ${(+(i * 1000).toPrecision(2))} mA. Up to 20 mA is safe.` : ''; },
  board: { edge: ['J1'], edgeWhy: 'People plug wires into connectors, so they belong at the edge of the board.' },
  quiz: [['What happens if you leave out the resistor?', ['The LED burns out', 'The LED is dimmer', 'Nothing changes'], 0, 'Nothing else limits the current, so far too much flows.'], ['Your LED stays dark. What do you check first?', ['Its direction', 'The board colour', 'The hole size'], 0, 'An LED only conducts one way. Backwards is the most common mistake.'], ['Two labels say GND but no line joins them. Are they connected?', ['Yes', 'No', 'Only on the top side'], 0, 'Points with the same net name are always one connection.']],
  real: 'Connect 5 V to the +5V pin and ground to the other. The LED should light at once.', next: 'Try a brighter or dimmer LED. Use the LED calculator to pick a new resistor for 5 mA, then change it and watch the power check.' },

{ id: 'button', t: 'USB push light', lv: 'First steps', goal: 'A white light powered from any USB-C cable, lit while you hold a button.', learn: ['How USB-C gives you power', 'How a switch works in a circuit', 'Why LED colour changes the resistor'], size: [36, 24],
  parts: { J1: ['kUSB_C_Receptacle_PowerOnly_6P', 0, 0, { val: 'USB-C power' }], R1: ['R', 20, -7, { val: '5.1k', fp: E8 }], R2: ['R', 20, 0, { val: '5.1k', fp: E8 }], SW1: ['SW', 0, 14, { val: 'Button' }], R3: ['R', 11, 14, { val: '220', fp: E8 }], D1: ['LED', 22, 14, { val: 'White', fp: L8 }] },
  steps: [
    { t: 'Place the USB-C power socket', place: ['J1'], why: 'This version of the socket has power pins only, with no data. That makes it cheap and possible to solder by hand.', card: 'r-usbc' },
    { t: 'Add two 5.1k resistors', place: ['R1', 'R2'], val: ['R1', 'R2'], why: 'USB-C chargers stay off until they sense a device. These two resistors are the signal that says "I am here, send 5 V".', more: 'A USB-C plug fits either way up, so there are two sensing pins, CC1 and CC2. Only one is used at a time, and you cannot know which. That is why each needs its own resistor.', card: 'r-usbc' },
    { t: 'Label power and ground', net: { '+5V': ['J1.A9+B9'], GND: ['J1.A12+B12', 'J1.S1'] }, why: 'The socket calls its power pins VBUS. On this board you can name that net +5V, because that is what USB gives. Label both VBUS pins, both GND pins and the metal shield.', card: 'ground' },
    { t: 'Connect the sensing resistors', net: { CC1: ['J1.A5', 'R1.1'], CC2: ['J1.B5', 'R2.1'], GND: ['R1.2', 'R2.2'] }, why: 'One resistor from CC1 to ground, the other from CC2 to ground. Do not join CC1 and CC2 together.', card: 'r-usbc' },
    { t: 'Place the button, a resistor and a white LED', place: ['SW1', 'R3', 'D1'], val: ['R3', 'D1'], why: 'Set the resistor to 220 and type White as the LED’s value, so the app knows which kind it is.', more: 'White and blue LEDs keep about 3 V for themselves, not 1.9 V. That leaves only 2 V for the resistor. 2 V ÷ 220 Ω = 9 mA, about the same brightness current as before.', card: 'r-led' },
    { t: 'Wire them in a chain', net: { '+5V': ['SW1.1'], LIGHT: ['SW1.2', 'R3.1'], LED_A: ['R3.2', 'D1.2'], GND: ['D1.1'] }, why: 'Power, then button, then resistor, then LED, then ground. The button is a gap in the loop. Pressing it closes the gap.', card: 'r-button' }],
  board: { edge: ['J1'], edgeWhy: 'The opening of the socket must face outwards, right at the edge, or a cable will not fit.' },
  quiz: [['Your board gets no power from a USB-C charger. What is the likely cause?', ['Missing or wrong 5.1k resistors', 'The LED is the wrong colour', 'The button is too big'], 0, 'Without them the charger never switches on.'], ['Why is the white LED’s resistor smaller than the red one’s was?', ['White LEDs use up more of the voltage', 'White LEDs are bigger', 'USB is weaker'], 0, 'With less voltage left over, a smaller resistor gives the same current.'], ['Could the button go after the LED instead?', ['Yes, anywhere in the loop', 'No, only before the resistor'], 0, 'Breaking the loop at any point stops the current everywhere.']],
  real: 'Plug in a USB-C cable and hold the button. If it stays dark, try the cable the other way up. If that helps, one of the 5.1k resistors has a bad joint.', next: 'Swap the button for a slide switch so the light stays on, or add a second LED with its own resistor beside the first.' },

{ id: 'blink', t: 'Blinking light', lv: 'Using chips', goal: 'A 555 timer chip that flashes an LED about once a second, with no programming.', learn: ['How to connect your first chip', 'How a resistor and capacitor make time', 'Why every chip needs a small capacitor beside it'], size: [38, 26],
  parts: { J1: ['H1x2', -20, 0, { val: '5V IN' }], U1: ['NE555', 14, 4, {}], C1: ['C', 30, -5, { val: '100nF', fp: E8 }], R1: ['R', -4, -7, { val: '10k', fp: E8 }], R2: ['R', -4, 4, { val: '68k', fp: E8 }], C2: ['C', 2, 11, { val: '10uF', fp: E8, rot: 3 }], C3: ['C', 7, 14, { val: '10nF', fp: E8, rot: 3 }], R3: ['R', 28, 2, { val: '1k', fp: E8 }], D1: ['LED', 38, 2, { val: 'Red', fp: L8 }] },
  steps: [
    { t: 'Place the power header and the 555', place: ['J1', 'U1'], why: 'The 555 is one of the best-selling chips ever made. It watches a voltage rise and fall, and flips its output each time.', card: 'sheet' },
    { t: 'Power the chip', net: { '+5V': ['J1.1', 'U1.8'], GND: ['J1.2', 'U1.1'] }, why: 'Every chip has supply pins. Connect these first and check them twice. Swapped power is the quickest way to kill a chip.', card: 'ground' },
    { t: 'Add its 100 nF capacitor', place: ['C1'], val: ['C1'], net: { '+5V': ['C1.1'], GND: ['C1.2'] }, why: 'Each time the 555 flips it gulps current. This capacitor sits beside it like a small water tank, so the supply does not dip.', more: 'You will put 100 nF beside every chip you ever use. It is called a decoupling capacitor. Its position on the board matters as much as the wire, as you will see later.', card: 'r-decouple' },
    { t: 'Add the timing parts', place: ['R1', 'R2', 'C2'], val: ['R1', 'R2', 'C2'], why: 'You need 10k, 68k and 10uF. The capacitor fills through the resistors like a bucket through a thin pipe. Bigger values mean slower flashing.', more: 'The flash time is 0.69 × (R1 + 2 × R2) × C. That is 0.69 × 146,000 × 0.00001 = 1.01 seconds. Open the 555 calculator to try other values.', calc: 't555', card: 'units' },
    { t: 'Wire the timing chain', net: { '+5V': ['R1.1'], DIS: ['U1.7', 'R1.2', 'R2.1'], TIMING: ['R2.2', 'U1.6', 'U1.2', 'C2.1'], GND: ['C2.2'] }, why: 'From +5V: the 10k, then DIS, then the 68k, then THR and TRG joined together, then the 10uF to ground.', more: 'While the output is high, the capacitor fills through both resistors. At two thirds of the supply, THR notices and the chip opens DIS, which empties the capacitor through the 68k. At one third, TRG notices and it starts again.', card: 'schematic' },
    { t: 'Deal with the two leftover pins', place: ['C3'], val: ['C3'], net: { '+5V': ['U1.4'], CTL: ['U1.5', 'C3.1'], GND: ['C3.2'] }, why: 'RST would stop the timer if it went low, so tie it to +5V. CTL gets a 10nF capacitor to keep noise out.', more: 'Never leave a chip’s input floating. An unconnected input picks up noise and changes at random. The datasheet always says what to do with pins you do not need.', card: 'sheet' },
    { t: 'Add the LED on the output', place: ['R3', 'D1'], val: ['R3', 'D1'], net: { OUT: ['U1.3', 'R3.1'], LED_A: ['R3.2', 'D1.2'], GND: ['D1.1'] }, why: 'You know this part from the first project. Use 1k this time for a softer light.', card: 'r-led' }],
  board: { edge: ['J1'], near: [['C1', 'U1', '8', 7]], nearWhy: 'A decoupling capacitor only helps if it is close. Long tracks slow it down. Keep it within 7 mm of the chip’s VCC pin.' },
  quiz: [['You want the light to flash slower. What do you change?', ['A bigger capacitor or resistor', 'A bigger LED', 'A thicker track'], 0, 'More capacitance or more resistance both take longer to fill.'], ['Where does the 100 nF capacitor go on the board?', ['Right beside the chip’s supply pin', 'Next to the power connector', 'Anywhere on the net'], 0, 'Its job is to be close. Far away it does little.'], ['What do you do with an input pin you do not need?', ['Tie it as the datasheet says', 'Leave it unconnected', 'Cut it off'], 0, 'Floating inputs behave at random.']],
  real: 'Give it 5 V and count the flashes for ten seconds. Between 8 and 12 is normal, because capacitors vary.', next: 'Make it flash twice as fast. Work out which part to change with the 555 calculator, then change it.' },

{ id: 'supply', t: '3.3 V power supply', lv: 'Power', goal: 'A fused supply that turns 5 V into the 3.3 V most modern chips need.', learn: ['How a regulator works, and why it gets warm', 'What a fuse protects', 'Why power tracks are wide'], size: [46, 28], el: { i: { '+3V3': .3 } },
  parts: { J1: ['H1x2', -20, 0, { val: '5V IN', fp: 'TERM-2' }], F1: ['kPolyfuse', -8, -1, { val: '500mA' }], C1: ['C', -8, 8, { val: '10uF', fp: E8 }], U1: ['AMS1117', 6, 0, {}], C2: ['C', 20, 6, { val: '22uF', fp: E8 }], C3: ['C', 20, 13, { val: '100nF', fp: E8 }], R1: ['R', -4, 19, { val: '1k', fp: E8 }], D1: ['LED', 7, 19, { val: 'Green', fp: L8 }], J2: ['H1x2', 34, 0, { val: '3V3 OUT', fp: 'TERM-2', mir: 1 }] },
  steps: [
    { t: 'Place the input connector and a fuse', place: ['J1', 'F1'], why: 'The app picks screw terminals here, which grip thick wires well. The fuse is a resettable type: it cuts the current if something shorts, then recovers when it cools.', card: 'ground' },
    { t: 'Run power through the fuse', net: { VIN: ['J1.1', 'F1.1'], '+5V': ['F1.2'], GND: ['J1.2'] }, sup: { VIN: 5 }, why: 'Label the connector side VIN and the protected side +5V. Everything after the fuse is safe from a dead short.', more: 'These are two different nets even though both are 5 V. A fuse, switch or resistor always separates one net from another.', card: 'schematic' },
    { t: 'Place the regulator', place: ['U1'], net: { '+5V': ['U1.3'], GND: ['U1.1'], '+3V3': ['U1.2'] }, why: 'The AMS1117 holds its output at 3.3 V, however the input wobbles. Label its output +3V3.', more: 'It works like a tap that adjusts itself. The spare 1.7 V has to go somewhere, so it becomes heat: 1.7 V × 0.3 A = 0.5 W. That is warm, but fine. At 1 A it would be 1.7 W, and it would shut down.', calc: 'heat', card: 'regs' },
    { t: 'Add the input and output capacitors', place: ['C1', 'C2', 'C3'], val: ['C1', 'C2', 'C3'], net: { '+5V': ['C1.1'], '+3V3': ['C2.1', 'C3.1'], GND: ['C1.2', 'C2.2', 'C3.2'] }, why: 'Use 10uF on the input, then 22uF and 100nF on the output. Without them, this regulator can swing up and down instead of holding steady.', more: 'Big capacitors handle slow, large changes. Small ones handle fast, tiny ones. Using both covers everything.', card: 'caps' },
    { t: 'Add a power light', place: ['R1', 'D1'], val: ['R1', 'D1'], net: { '+3V3': ['R1.1'], LED_A: ['R1.2', 'D1.2'], GND: ['D1.1'] }, why: 'A light on the 3.3 V side tells you at a glance that the regulator works. Type Green as its value.', card: 'r-led' },
    { t: 'Place the output connector', place: ['J2'], net: { '+3V3': ['J2.1'], GND: ['J2.2'] }, why: 'This feeds your next project. Always bring ground out beside the supply.', card: 'ground' }],
  board: { edge: ['J1', 'J2'], edgeWhy: 'Put the input on one side and the output on the other, so power flows across the board in one direction.', near: [['C2', 'U1', '2', 12]], nearWhy: 'The 22uF capacitor keeps the regulator steady, so it belongs beside its output pin. Within 12 mm is fine for this part.', width: { VIN: .8, '+5V': .8, '+3V3': .8 }, widthWhy: 'Thin tracks resist current and warm up. This board carries 300 mA, so give the three power nets 0.8 mm.' },
  quiz: [['A linear regulator takes 12 V in and gives 3.3 V at 0.5 A. How much heat is that?', ['About 4.4 W, far too much', 'About 0.4 W, fine', 'None'], 0, '(12 − 3.3) × 0.5 = 4.35 W. Use a buck converter instead.'], ['Which nets need wide tracks?', ['The ones that carry power', 'All of them', 'Only the longest'], 0, 'Width is about current, not length or importance.'], ['Your output reads 0 V and the regulator is very hot. What is likely?', ['A short on the output', 'The LED is backwards', 'The board is too small'], 0, 'It is trying to feed a short circuit. Unplug it and beep test +3V3 to GND.']],
  real: 'Before connecting anything to it, measure the output with a meter. It should read between 3.13 and 3.46 V.', next: 'Open the regulator heat calculator. Find the highest input voltage that keeps the heat under 0.8 W at 300 mA.' },

{ id: 'motor', t: 'Motor switch', lv: 'Power', goal: 'A tiny signal from any controller switches a 12 V motor or LED strip.', learn: ['How a MOSFET lets a weak signal control real power', 'Why motors need a diode', 'Mounting holes and high-current tracks'], size: [50, 32], el: { i: { '+12V': 1 } },
  parts: { J1: ['H1x2', -22, 0, { val: '12V IN', fp: 'TERM-2' }], J2: ['H1x2', 34, 0, { val: 'MOTOR', fp: 'TERM-2', mir: 1 }], J3: ['H1x2', -22, 14, { val: 'CONTROL' }], Q1: ['NMOS', 12, 13, {}], R1: ['R', -6, 13, { val: '100', fp: E8 }], R2: ['R', 1, 20, { val: '10k', fp: E8, rot: 3 }], D1: ['DS', 18, 4, {}], C1: ['CP', -4, 2, { val: '100uF', fp: 'CP-RADIAL-6.3' }] },
  steps: [
    { t: 'Place three connectors', place: ['J1', 'J2', 'J3'], why: 'Power in, motor out, and a control signal. Place them in that order. The third one is a small pin header, because signals are tiny.', card: 'trans' },
    { t: 'Label the supply', net: { '+12V': ['J1.1', 'J2.1'], GND: ['J1.2', 'J3.2'] }, why: '12 V goes straight to one side of the motor. You will switch the other side. The controller’s ground must join yours, or its signal means nothing.', card: 'ground' },
    { t: 'Place the MOSFET', place: ['Q1'], net: { MOTOR_LOW: ['J2.2', 'Q1.3'], GND: ['Q1.2'] }, why: 'A MOSFET is a switch worked by voltage. Its gate barely draws any current, so even a weak chip pin can control amps. D goes to the motor and S goes to ground.', more: 'Switching the ground side is called low-side switching. It is the simplest way, because the gate voltage is measured from the source, and the source sits at 0 V.', card: 'trans' },
    { t: 'Add the two gate resistors', place: ['R1', 'R2'], val: ['R1', 'R2'], net: { CONTROL: ['J3.1', 'R1.1'], GATE: ['R1.2', 'Q1.1', 'R2.1'], GND: ['R2.2'] }, why: 'The 100 softens the signal. The 10k pulls the gate to ground, so the motor stays off when nothing is connected.', more: 'A gate holds its charge. Without the 10k, a floating gate can leave the MOSFET half on, where it overheats. This is the resistor people forget.', card: 'r-mosfet' },
    { t: 'Add the diode', place: ['D1'], net: { '+12V': ['D1.1'], MOTOR_LOW: ['D1.2'] }, why: 'A motor is a coil. When you switch it off, it kicks back with a high voltage that can destroy the MOSFET. The diode gives that kick a safe path. The stripe side goes to +12V.', more: 'In normal running the diode is backwards and does nothing. Fit it the wrong way round and it shorts your supply, so always check the stripe.', card: 'way' },
    { t: 'Add a storage capacitor', place: ['C1'], val: ['C1'], net: { '+12V': ['C1.1'], GND: ['C1.2'] }, why: 'A motor takes a big gulp when it starts. Set this to 100uF, and mind the direction: pin 1 is +. Buy one rated for 25 V.', card: 'caps' }],
  board: { edge: ['J1', 'J2', 'J3'], edgeWhy: 'Keep the two power connectors at the edge, and the small control header at the edge too, away from the motor wires.', holes: 4, holesWhy: 'Motors shake, and a loose board shorts on things. Add a mounting hole in each corner with the Hole tool (H). 3.2 mm fits an M3 screw.', width: { '+12V': 1, MOTOR_LOW: 1 }, widthWhy: 'These two nets carry the motor’s current, up to 1 A here. Set both to 1 mm. The gate wires carry almost nothing and can stay thin.' },
  quiz: [['What does the diode across the motor do?', ['Absorbs the kick when it switches off', 'Makes it spin faster', 'Stops it running backwards'], 0, 'Coils fight any sudden change in current. The diode gives it somewhere to go.'], ['The motor runs as soon as power is on, with no signal. What is missing?', ['The 10k from gate to ground', 'The 100 µF capacitor', 'A bigger motor'], 0, 'The gate is floating, so the MOSFET can turn itself on.'], ['Why join the controller’s ground to this board?', ['Voltage is measured between two points', 'To cool the MOSFET', 'It is not needed'], 0, 'A 3.3 V signal only means 3.3 V compared with a shared ground.']],
  real: 'Test it first with a 12 V LED strip or a small motor. Touch CONTROL to 3.3 V or 5 V: the load should run. Let go: it should stop.', next: 'Look at the 4-channel power switch template. Find the parts you just used, repeated four times.' },

{ id: 'tiny', t: 'Your first computer', lv: 'Microcontrollers', goal: 'An ATtiny85 microcontroller with a button and an LED that you program yourself.', learn: ['What a microcontroller needs to run', 'How to get your program into it', 'How code and wiring fit together'], size: [42, 30],
  parts: { J1: ['H1x2', -18, 0, { val: '5V IN' }], U1: ['ATTINY85', 4, 2, {}], C1: ['C', -14, 10, { val: '100nF', fp: E8 }], R1: ['R', 22, 12, { val: '10k', fp: E8 }], J2: ['H2x3', 36, 0, { val: 'PROGRAM' }], R2: ['R', 22, 18, { val: '330', fp: E8 }], D1: ['LED', 34, 18, { val: 'Green', fp: L8 }], SW1: ['SW', 22, 24, { val: 'Button' }] },
  steps: [
    { t: 'Place power and the chip', place: ['J1', 'U1'], net: { '+5V': ['J1.1', 'U1.8'], GND: ['J1.2', 'U1.4'] }, why: 'The ATtiny85 is a whole computer in eight pins. It has its own clock inside, so it needs very little around it.', card: 'sheet' },
    { t: 'Add its capacitor', place: ['C1'], val: ['C1'], net: { '+5V': ['C1.1'], GND: ['C1.2'] }, why: 'By now you know this one: 100 nF for every chip, right beside its supply pin.', card: 'r-decouple' },
    { t: 'Hold reset high', place: ['R1'], val: ['R1'], net: { '+5V': ['R1.1'], RESET: ['R1.2', 'U1.1'] }, why: 'When RST goes low, the chip restarts. A 10k resistor to +5V keeps it running and still lets a programmer pull it low.', more: 'This is a pull-up resistor. It gives a wire a default level but is weak enough to be overruled. You will use them for buttons, resets and I²C.', card: 'r-button' },
    { t: 'Add the programming header', place: ['J2'], net: { MISO: ['U1.6', 'J2.1'], '+5V': ['J2.2'], SCK: ['U1.7', 'J2.3'], MOSI: ['U1.5', 'J2.4'], RESET: ['J2.5'], GND: ['J2.6'] }, why: 'This is how your code gets in. The order of these six pins is a standard called ISP, so a ready-made programmer fits straight on.', more: 'Pin 1 is MISO, 2 is power, 3 is SCK, 4 is MOSI, 5 is reset and 6 is ground. Always copy a standard pinout exactly. It costs nothing, and every cable will fit.', card: 'buses' },
    { t: 'Add an LED on PB4', place: ['R2', 'D1'], val: ['R2', 'D1'], net: { LED: ['U1.3', 'R2.1'], LED_A: ['R2.2', 'D1.2'], GND: ['D1.1'] }, why: 'Your code turns pin PB4 on and off. Use 330 and a green LED.', card: 'r-led' },
    { t: 'Add a button on PB3', place: ['SW1'], net: { BUTTON: ['U1.2', 'SW1.1'], GND: ['SW1.2'] }, why: 'One side to PB3, the other to ground. The chip has a pull-up resistor inside that your code switches on, so you do not need to add one.', card: 'r-button' }],
  board: { edge: ['J1', 'J2'], near: [['C1', 'U1', '8', 7]], text: 1, textWhy: 'In six months you will not remember which pin is which. Use the Text tool (T) to print something useful on the board, such as its name or "5V IN".' },
  code: { name: 'button_light.ino', lang: 'Arduino', text: `// Press the button to switch the light on or off.
const int LED = 4;      // PB4, chip pin 3
const int BUTTON = 3;   // PB3, chip pin 2
bool lit = false;

void setup() {
  pinMode(LED, OUTPUT);
  pinMode(BUTTON, INPUT_PULLUP);   // uses the resistor inside the chip
}

void loop() {
  if (digitalRead(BUTTON) == LOW) {   // pressed reads LOW
    lit = !lit;
    digitalWrite(LED, lit);
    delay(30);                        // let the contacts settle
    while (digitalRead(BUTTON) == LOW) {}   // wait for release
    delay(30);
  }
}
`, how: 'Install the Arduino IDE, add ATtiny support (search for "ATTinyCore"), choose ATtiny85 at 8 MHz internal, and upload with a USBasp or an Arduino Uno running "ArduinoISP". The first time, choose "Burn Bootloader" once to set the clock.' },
  quiz: [['The button connects its pin to ground. What does the code read when you press it?', ['LOW', 'HIGH', 'A number up to 1023'], 0, 'The pull-up holds it HIGH until you press, so pressed means LOW.'], ['What is the programming header for?', ['Getting your code into the chip', 'Powering the LED', 'Cooling'], 0, 'The program goes in through MISO, MOSI, SCK and reset.'], ['The chip restarts at random. What do you check first?', ['The 100 nF capacitor and the reset pull-up', 'The LED colour', 'The board size'], 0, 'Supply dips and a floating reset are the usual causes.']],
  real: 'Measure +5V at the chip first. Then plug in the programmer, upload the code and press the button.', next: 'Change the code so that a long press makes the light blink. No new parts needed. That is the point of a microcontroller.' },

{ id: 'room', t: 'Room monitor', lv: 'Putting it together', goal: 'A Raspberry Pi Pico board that measures temperature and humidity, and beeps when the room is too hot.', learn: ['Building around a ready-made module', 'Reading a sensor', 'Combining everything from the earlier projects'], size: [74, 62],
  parts: { U1: ['kPICO', 0, 0, {}], U2: ['kDHT11', 30, -14, {}], R1: ['R', 44, -10, { val: '10k', fp: E8 }], C1: ['C', 30, -6, { val: '100nF', fp: E8 }], R2: ['R', 26, 4, { val: '330', fp: E8 }], D1: ['LED', 38, 4, { val: 'Red', fp: L8 }], SW1: ['SW', 26, 10, { val: 'Mute' }], R3: ['R', 26, 18, { val: '1k', fp: E8 }], Q1: ['NPN', 40, 18, {}], BZ1: ['kBuzzer', 50, 11, { val: '5V active' }], D2: ['D', 50, 6, {}] },
  steps: [
    { t: 'Place the Pico', place: ['U1'], net: { '+3V3': ['U1.36'], '+5V': ['U1.40'], GND: ['U1.3+8+13+18+23+28+33+38'] }, why: 'Using a finished module saves you the hard parts: USB, memory and tiny soldering. It takes 5 V from its USB socket and makes 3.3 V for you. Label pin 36, pin 40 and all the ground pins.', more: 'Most professional prototypes start this way. You can design the chip straight onto a later version once everything works.', card: 'place' },
    { t: 'Add the sensor', place: ['U2', 'R1', 'C1'], val: ['R1', 'C1'], net: { '+3V3': ['U2.1', 'R1.1', 'C1.1'], GND: ['U2.4', 'C1.2'], SENSOR: ['U2.2', 'R1.2', 'U1.22'] }, why: 'The DHT11 sends temperature and humidity down a single wire to GP17 (pin 22). That wire needs a 10k pull-up. Run the sensor from 3.3 V, because the Pico’s pins cannot take 5 V.', card: 'levels' },
    { t: 'Add a warning LED and a mute button', place: ['R2', 'D1', 'SW1'], val: ['R2', 'D1'], net: { LED: ['U1.20', 'R2.1'], LED_A: ['R2.2', 'D1.2'], GND: ['D1.1', 'SW1.2'], MUTE: ['U1.19', 'SW1.1'] }, why: 'LED with 330 on GP15 (pin 20). Button from GP14 (pin 19) to ground. You have built both before, so try this step without help.', card: 'r-led' },
    { t: 'Add the buzzer, with its own switch', place: ['R3', 'Q1', 'BZ1', 'D2'], val: ['R3'], net: { BUZZ: ['U1.21', 'R3.1'], BASE: ['R3.2', 'Q1.1'], GND: ['Q1.2'], BUZZ_LOW: ['Q1.3', 'BZ1.2', 'D2.2'], '+5V': ['BZ1.1', 'D2.1'] }, why: 'A buzzer needs more current than a Pico pin should give, so a transistor does the work. It is the motor switch again, in miniature: 1k to the base, and a diode across the coil.', more: 'This uses an NPN transistor instead of a MOSFET. An NPN is turned on by current, so it needs the 1k base resistor. For 30 mA that is simple and cheap.', card: 'trans' },
    { t: 'Mark the unused pins', nc: ['U1'], why: 'The Pico has many spare pins. An X tells the checker, and anyone reading your drawing, that you left them empty on purpose.', card: 'schematic' }],
  board: { edge: ['U1'], edgeWhy: 'The Pico’s USB end must be at the edge so a cable can reach it. Keep the sensor well away from it, because the Pico is slightly warm.', near: [['C1', 'U2', '1', 12]], nearWhy: 'Same rule as always: the 100 nF goes beside the supply pin of the part it serves.', holes: 4, holesWhy: 'Add a mounting hole in each corner, so you can fit it in a case.' },
  code: { name: 'main.py', lang: 'MicroPython', text: `# Room monitor: warns when it is too hot. Hold the button to mute.
from machine import Pin
import dht, time

LIMIT = 28                                  # degrees C
sensor = dht.DHT11(Pin(17))
led = Pin(15, Pin.OUT)
buzzer = Pin(16, Pin.OUT)
mute = Pin(14, Pin.IN, Pin.PULL_UP)

while True:
    try:
        sensor.measure()
        t, h = sensor.temperature(), sensor.humidity()
        print(t, "C", h, "%")
        hot = t > LIMIT
        led.value(hot)
        buzzer.value(hot and mute.value())  # pressed reads 0
    except OSError:
        print("Sensor did not answer. Check its wiring.")
    time.sleep(1)
    buzzer.value(0)
    time.sleep(1)
`, how: 'Install Thonny, plug in the Pico, and choose "Install MicroPython" in the bottom right corner. Paste the code and save it to the Pico as main.py, so it starts by itself.' },
  quiz: [['Why not power the DHT11 from 5 V here?', ['Its signal could put 5 V on a 3.3 V pin', 'It would measure too high', 'It would be too loud'], 0, 'The pull-up would lift the data wire to 5 V, which can damage the Pico.'], ['Why does the buzzer need a transistor?', ['It draws more than a pin should give', 'To change its pitch', 'To make it waterproof'], 0, 'Chip pins are for signals. Transistors handle loads.'], ['What is the best first test of a new board?', ['Check for shorts, then measure the supplies', 'Upload the code', 'Fit it in the case'], 0, 'Power first, always. Code cannot fix a short.']],
  real: 'Solder sockets for the Pico so you can remove it. Run the code, watch the readings in Thonny, then warm the sensor with your hand.', next: 'You can now design your own board. Start from a template, or write down what you want it to do, list the parts, and use the same order: power, chip, inputs, outputs, checks.' }
];
const byId = id => P.COURSE.find(c => c.id === id);
P.courseDoc = id => { const c = byId(id), d = P.newDoc(c.t); d.tut = { id }; Object.assign(d.pcb.outline, { w: c.size[0], h: c.size[1] }); d.elec = { v: {}, i: { ...(c.el?.i || {}) } }; for (const s of c.steps) Object.assign(d.elec.v, s.sup || {}); return d; };

/* which of the learner's parts plays which role, and which end of a resistor is which */
const pinsOf = s => { const [r, n] = s.split('.'); return n.split('+').map(x => [r, x]); };
const perms = a => a.length < 2 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map(r => [x, ...r]));
const same = (a, b) => { const x = P.parseVal(a), y = P.parseVal(b); return isFinite(x) && isFinite(y) && x ? Math.abs(x - y) <= y * .06 : String(a).trim().toLowerCase() === String(b).trim().toLowerCase(); };
const isSup = n => P.isGnd(n) || P.netVolts(n) != null || n === 'VIN';
const supOk = (want, have) => !!have && (P.isGnd(want) ? P.isGnd(have) : want === have || !/^\+?VIN$/.test(want) && !/^NC-|^Net-/.test(have) && P.netVolts(have) === P.netVolts(want) && P.netVolts(want) != null);
function assign(d, c, nl) {
  const roles = Object.keys(c.parts), kinds = {}, S = d.sch.parts; for (const r of roles) (kinds[c.parts[r][0]] = kinds[c.parts[r][0]] || []).push(r);
  let maps = [{}]; for (const k in kinds) { const have = S.filter(p => p.k === k).slice(0, kinds[k].length); while (have.length < kinds[k].length) have.push(null); const ps = kinds[k].length > 1 && kinds[k].length < 5 ? perms(have) : [have]; const next = [], seen = new Set(); for (const p of ps) { const key = p.map(x => x?.id).join(); if (seen.has(key)) continue; seen.add(key); for (const m of maps) { const o = { ...m }; kinds[k].forEach((r, i) => { o[r] = p[i]; }); next.push(o); } } maps = next; }
  const first = {}, conns = []; for (const s of c.steps) for (const n in s.net || {}) for (const t of s.net[n]) { if (isSup(n)) conns.push([t, n, 1]); else if (!first[n]) first[n] = t; else conns.push([t, first[n], 0]); }
  let best = null;
  for (const m of maps) {
    const flips = {}, N = (r, n) => { const p = m[r]; if (!p) return; if (flips[r]) n = n === '1' ? '2' : '1'; return nl.pinNet[p.id + '.' + n]; }, okc = ([a, b, sup]) => pinsOf(a).every(([r, n]) => { const x = N(r, n); return sup ? supOk(b, x) : !!x && !/^NC-/.test(x) && x === N(...pinsOf(b)[0]); });
    let sc = roles.reduce((s, r) => s + (m[r] && same(m[r].val, c.parts[r][3].val ?? m[r].val) ? .5 : 0), 0); const sy = roles.filter(r => m[r] && SYM2.test(c.parts[r][0])), cnt = () => conns.reduce((s, q) => s + okc(q), 0);
    let top = -1, pick = {}; if (sy.length < 7) for (let b = 0; b < 1 << sy.length; b++) { sy.forEach((r, i) => { flips[r] = b >> i & 1; }); const n = cnt(); if (n > top) { top = n; pick = { ...flips }; } } Object.assign(flips, pick); const tot = sc + top; if (!best || tot > best.sc + 1e-9) best = { sc: tot, m, flips: { ...pick } };
  }
  const { m, flips } = best, num = (r, n) => flips[r] ? n === '1' ? '2' : '1' : n, N = (r, n) => m[r] ? nl.pinNet[m[r].id + '.' + num(r, n)] : undefined;
  return { m, flips, num, N, first, ok: (t, n) => pinsOf(t).every(([r, x]) => { const v = N(r, x); return isSup(n) ? supOk(n, v) : !!v && !/^NC-/.test(v) && v === N(...pinsOf(first[n])[0]); }), roles };
}
const nameOf = (c, a, r) => a.m[r]?.ref || r, partName = k => P.LIB[k].name.replace(/,.*| voltage| timer/g, '');
function pinName(c, a, t) { const [r, ns] = t.split('.'), k = c.parts[r][0], ref = nameOf(c, a, r), l = P.LIB[k].sym.p; if (ns.includes('+')) { const nm = l.find(q => q.n === ns.split('+')[0]).name, all = ns.split('+'); return all.length > 2 ? `all ${ref} ${nm} pins` : `${ref} ${nm} (pins ${all.join(' and ')})`; } if (SYM2.test(k)) return ns === '1' ? `one end of ${ref}` : `the other end of ${ref}`; const q = l.find(q => q.n === ns); if (/^(LED|D|DS)$/.test(k)) return `${ref} ${ns === '2' ? '+ side' : '− side'}`; if (k === 'CP') return `${ref} ${ns === '1' ? '+ side' : '− side'}`; return q.name && q.name !== ns ? `${ref} ${q.name} (pin ${ns})` : `${ref} pin ${ns}`; }

/* distance helpers for the board steps */
const padAt = (d, c, p, n) => (c.A?.items || []).find(i => i.k === 'pad' && i.id === p.id && i.n === n);
function edgeGap(d, p) { const s = d.pcb.fps[p.id]; if (!s || !P.inPoly(s.x, s.y, P.outlinePts(d))) return 99; const b = P.bounds(d), f = P.getFp(d, p.fp), xs = [], ys = []; for (const q of f.pads) { const [x, y] = P.fpXY(s, q.x, q.y); xs.push(x); ys.push(y); } return Math.min(Math.min(...xs) - b[0], Math.min(...ys) - b[1], b[2] - Math.max(...xs), b[3] - Math.max(...ys)); }
const EDGE = 8;

/* the steps, with a live checklist for each */
P.tutorial = function (d, c) {
  const T = byId(d.tut?.id); if (!T) return null; const a = assign(d, T, c.nl), out = [], B = T.board || {}, U = r => nameOf(T, a, r), all = T.roles || Object.keys(T.parts);
  T.steps.forEach((s, si) => {
    const it = []; for (const r of s.place || []) it.push({ t: `${partName(T.parts[r][0])}${a.m[r] ? ` ${U(r)}` : ''} is on the sheet`, ok: !!a.m[r], place: r });
    for (const r of s.val || []) it.push({ t: `${a.m[r] ? U(r) : partName(T.parts[r][0])} is set to ${T.parts[r][3].val}`, ok: !!a.m[r] && same(a.m[r].val, T.parts[r][3].val), val: r });
    for (const r of s.fp || []) it.push({ t: `${U(r)} uses footprint ${T.parts[r][3].fp}`, ok: a.m[r]?.fp === T.parts[r][3].fp, fp: r });
    for (const n in s.net || {}) for (const t of s.net[n]) if (isSup(n)) it.push({ t: `${pinName(T, a, t)} to ${n}`, ok: a.ok(t, n), con: [t, n] }); else if (a.first[n] !== t) it.push({ t: `${pinName(T, a, a.first[n])} to ${pinName(T, a, t)}`, ok: a.ok(t, n), con: [t, n] });
    for (const r of s.nc || []) { const p = a.m[r]; it.push({ t: `Unused ${U(r)} pins are marked`, ok: !!p && !P.unusedPins(d, c.nl, p).length, nc: r }); }
    it.forEach(i => { i.t = i.t[0].toUpperCase() + i.t.slice(1); }); const miss = it.find(i => !i.ok); let act = null, act2 = null, hint = '';
    if (miss?.place) act = [`Get the ${partName(T.parts[miss.place][0]).replace(/^[A-Z](?=[a-z])/, x => x.toLowerCase())}`, 'place:' + T.parts[miss.place][0]]; else if (miss?.val || miss?.fp) act = ['Select it', 'tsel:' + a.m[miss.val || miss.fp]?.id];
    else if (miss?.con) { const n = miss.con[1], need = it.filter(i => !i.ok && i.con).map(i => i.con[1]); act = P.isGnd(n) ? ['Ground tool', 'gnd'] : isSup(n) ? [`Power tool, ${n}`, 'pwr:' + n] : ['Wire tool', 'wire']; if (!P.isGnd(n) && need.some(P.isGnd)) act2 = ['Ground tool', 'gnd'];
      for (const r of new Set(it.filter(i => i.con).flatMap(i => pinsOf(i.con[0]).map(q => q[0])))) if (/^(LED|D|DS|CP)$/.test(T.parts[r][0]) && a.m[r]) { const x = a.N(r, '1'), y = a.N(r, '2'), w = {}; for (const st of T.steps.slice(0, si + 1)) for (const n in st.net || {}) for (const t of st.net[n]) if (t.startsWith(r + '.')) w[t.split('.')[1]] = n; const is = (n, v) => n && v && !/^NC-/.test(v) && (isSup(n) ? supOk(n, v) : a.first[n].split('.')[0] !== r && v === a.N(...pinsOf(a.first[n])[0])); if ((is(w[1], y) || is(w[2], x)) && !is(w[1], x) && !is(w[2], y)) hint = `${U(r)} is backwards. Select it and press M to turn it round.`; } }
    else if (miss?.nc) act = ['Mark them for me', 'tdo'];
    out.push({ id: 's' + si, t: s.t, why: s.why, more: s.more, items: it, act, act2, hint, card: s.card, calc: s.calc, can: 1, done: it.every(i => i.ok), si, parts: [...new Set(it.flatMap(i => i.place || i.val || i.fp || i.nc ? [i.place || i.val || i.fp || i.nc] : pinsOf(i.con[0]).map(q => q[0])))].map(r => a.m[r]?.id).filter(Boolean) });
  });
  /* is anything joined that should be apart? */
  const own = {}; let mix = ''; for (const s of T.steps) for (const n in s.net || {}) for (const t of s.net[n]) for (const [r, x] of pinsOf(t)) { const v = a.N(r, x); if (!v || /^NC-/.test(v)) continue; if (own[v] && own[v] !== n) mix = mix || `${own[v]} and ${n} are joined together`; own[v] = own[v] || n; }
  const el = (c.el?.issues || []).filter(e => !/mm track/.test(e.msg)), er = c.erc || [];
  out.push({ id: 'safe', t: 'Check the circuit', why: mix ? mix + '. Look for a wire that touches the wrong pin.' : er[0]?.msg || el[0]?.msg || 'The app now solves the circuit and compares every part with its limits.', items: [{ t: 'Every pin is connected', ok: !er.length }, { t: 'Nothing is joined by mistake', ok: !mix }, { t: 'No part gets too much, or is backwards', ok: !el.length }], act: ['Open the power check', 'elec'], act2: ['Show the checks', 'checks'], card: 'errors', done: !er.length && !mix && !el.length, ok: T.say?.(c) || '' });
  const inside = new Set(d.sch.parts.filter(p => { const s = d.pcb.fps[p.id]; return s && P.inPoly(s.x, s.y, P.outlinePts(d)); }).map(p => p.id)), off = d.sch.parts.filter(p => !inside.has(p.id));
  if (B.edge) { const it = B.edge.map(r => ({ t: `${U(r)} ${T.parts[r][3].val ? `(${T.parts[r][3].val}) ` : ''}is at the edge`, ok: !!a.m[r] && edgeGap(d, a.m[r]) <= EDGE })); out.push({ id: 'edge', t: B.edge.length > 1 ? 'Put the connectors at the edge' : `Put ${U(B.edge[0])} at the edge`, why: (B.edgeWhy || 'Connectors belong at the edge, where a hand can reach them.') + ' Drag it from beside the board. Press R to turn it.', items: it, act: ['Go to the board', 'board'], can: 1, card: 'place', done: it.every(i => i.ok) }); }
  out.push({ id: 'place', t: 'Place everything else', why: 'Drag the other parts on. Put parts that connect to each other side by side. The thin grey lines show what joins to what, so try to keep them short and uncrossed.', items: [{ t: off.length ? `${off.length} part${off.length > 1 ? 's' : ''} still to place` : 'Every part is on the board', ok: !off.length }], act: ['Arrange them for me', 'tdo'], card: 'place', done: !off.length });
  if (B.near) { const it = B.near.map(([r, u, n, mm]) => { const p = a.m[r], q = a.m[u], y = q && padAt(d, c, q, n), z = p && y && ['1', '2'].map(i => padAt(d, c, p, i)).filter(i => i?.net === y.net)[0], g = y && z ? Math.hypot(y.x - z.x, y.y - z.y) : 99; return { t: `${U(r)} is within ${mm} mm of ${U(u)}${g < 99 ? ` (now ${g.toFixed(1)} mm)` : ''}`, ok: g <= mm }; }); out.push({ id: 'near', t: 'Move the capacitor close', why: B.nearWhy, items: it, act: ['Select it', 'tsel:' + (a.m[B.near[0][0]]?.id || '')], can: 1, card: 'place', done: it.every(i => i.ok) }); }
  if (B.holes) { const n = d.pcb.holes.length; out.push({ id: 'holes', t: 'Add mounting holes', why: B.holesWhy, items: [{ t: `${Math.min(n, B.holes)} of ${B.holes} holes`, ok: n >= B.holes }], act: ['Hole tool', 'hole'], can: 1, card: 'place', done: n >= B.holes }); }
  if (B.text) out.push({ id: 'text', t: 'Label your board', why: B.textWhy, items: [{ t: 'Some text is printed on the board', ok: d.pcb.texts.length > 0 }], act: ['Text tool', 'text'], can: 1, card: 'words', done: d.pcb.texts.length > 0 });
  out.push({ id: 'fill', t: 'Fill both sides with ground', why: 'Almost every part needs ground. A solid sheet of copper reaches them all, keeps the circuit quiet and spreads heat.', items: [{ t: 'Ground fill added', ok: d.pcb.zones.some(z => P.isGnd(z.net)) }], act: ['Add ground fill', 'ground'], card: 'tracks', done: d.pcb.zones.some(z => P.isGnd(z.net)) });
  if (B.width) { const it = Object.entries(B.width).map(([n, w]) => { const v = netFor(T, a, n); return { t: `${v || n} is ${w} mm or wider`, ok: !!v && (d.rules.netW[v] || d.rules.track) >= w - 1e-9 }; }); out.push({ id: 'width', t: 'Make the power tracks wide', why: B.widthWhy + ' Open the design rules and scroll to "Track width for each net".', items: it, act: ['Design rules', 'rules'], can: 1, card: 'tracks', calc: 'track', done: it.every(i => i.ok) }); }
  const n = c.rats, de = (c.drc || []).filter(e => e.sev === 'error' && !/^Not connected|not on the board/.test(e.msg)), ew = (c.el?.issues || []).filter(e => /mm track/.test(e.msg));
  out.push({ id: 'route', t: 'Draw the tracks', why: 'Tracks are the wires of your board. Try one yourself: pick the Route tool, click a pad, then click the pad it joins to. Press V to dive to the other side. Then let the app finish.', items: [{ t: n ? `${n} connection${n > 1 ? 's' : ''} left` : 'Everything is connected', ok: n === 0 }], act: ['Route tool', 'route'], act2: ['Route the rest for me', 'auto'], card: 'tracks', done: n === 0 });
  out.push({ id: 'clean', t: 'Clear the board checks', why: de[0] ? de[0].msg + '. ' + (de[0].fix || '') : ew[0] ? ew[0].msg + '. ' + (ew[0].fix || '') : 'The last safety net before you spend money.', items: [{ t: 'Nothing is too close or overlapping', ok: !de.length }, { t: 'Tracks are wide enough', ok: !ew.length }], act: ['Show the checks', 'checks'], card: 'errors', done: !de.length && !ew.length && n === 0 });
  out.push({ id: 'look', t: 'Look at it in 3D', why: 'Turn it round. Do connectors face outwards? Could you reach every joint with an iron?', act: ['Open 3D', '3d'], card: 'order', done: !!c.seen3d });
  out.push({ id: 'quiz', t: 'Three quick questions', why: 'See what stuck. You can try as often as you like.', act: ['Start', 'tquiz'], card: T.steps[1].card, done: !!c.quiz });
  out.push({ id: 'end', t: 'Finished. Now build it for real', why: T.real, more: T.next, act: ['Order the board', 'order'], act2: ['Build guide', 'build'], act3: T.code ? ['Get the code', 'tcode'] : null, card: 'first', done: false });
  let ok = true; for (const s of out) { s.done = !!s.done && ok; ok = s.done; } return out;
};
const netFor = (T, a, n) => { for (const s of T.steps) for (const t of s.net?.[n] || []) for (const [r, x] of pinsOf(t)) { const v = a.N(r, x); if (v && !/^NC-/.test(v)) return v; } };
/* size and value for the next part of this kind, so easy-to-solder sizes are chosen without extra clicks */
P.tutPart = function (d, k) { const T = byId(d.tut?.id); if (!T) return {}; const n = d.sch.parts.filter(p => p.k === k).length, r = Object.keys(T.parts).filter(r => T.parts[r][0] === k)[n], o = r && T.parts[r][3]; if (!o) return {}; const teach = T.steps.some(s => s.fp?.includes(r)); return { ...(o.fp && !teach ? { fp: o.fp } : {}), ...(o.val && /^(H|kUSB|kBuzzer|SW)/.test(k) ? { val: o.val } : {}) }; };
P.tutMore = (d, k) => { const T = byId(d.tut?.id); if (!T) return true; return d.sch.parts.filter(p => p.k === k).length < Object.values(T.parts).filter(q => q[0] === k).length; };
P.unusedPins = (d, nl, p) => { const nc = new Set(d.sch.nc.map(n => n.x + ',' + n.y)); return P.getPart(d, p.k).sym.p.filter(q => { if (q.t === 'nc') return false; const [x, y] = P.pinXY(d, p, q.n), e = nl.nets.get(nl.pinNet[p.id + '.' + q.n]); return (!e || e.pins.length < 2) && !d.sch.labels.some(l => l.x === x && l.y === y) && !nc.has(x + ',' + y); }); };
P.markUnused = function (d, p) { const u = P.unusedPins(d, P.netlist(d), p); for (const q of u) { const [x, y] = P.pinXY(d, p, q.n); d.sch.nc.push({ id: P.id(d, 'n'), x, y }); } return u.length; };

/* ================= "do it for me" ================= */
const hit = (a, b, m = .05) => a[0] < b[2] - m && a[2] > b[0] + m && a[1] < b[3] - m && a[3] > b[1] + m, segBox = (a, b) => [Math.min(a[0], b[0]) - .06, Math.min(a[1], b[1]) - .06, Math.max(a[0], b[0]) + .06, Math.max(a[1], b[1]) + .06];
const outDir = (d, p, n) => { const q = P.getPart(d, p.k).sym.p.find(q => q.n === n), v = { U: [0, 1], D: [0, -1], R: [-1, 0], L: [1, 0] }[q.d], a = P.symXY(p, q.x, q.y), b = P.symXY(p, q.x + v[0], q.y + v[1]); return [b[0] - a[0], b[1] - a[1]]; };
const wire = (d, a, b) => { if (a[0] !== b[0] || a[1] !== b[1]) d.sch.wires.push({ id: P.id(d, 'w'), x1: a[0], y1: a[1], x2: b[0], y2: b[1] }); };
const key = (nl, p, n) => nl.pinNet[p.id + '.' + n];
function tag(d, p, n, net) { // a short wire and a label, as the symbol if it fits and as a tag if not
  const v = outDir(d, p, n), a = P.pinXY(d, p, n), others = [...d.sch.labels.map(P.labelBox), ...d.sch.parts.filter(q => q !== p).map(q => P.partBox(d, q)), P.bodyBox(d, p), ...d.sch.wires.map(w => segBox([w.x1, w.y1], [w.x2, w.y2])), ...P.getPart(d, p.k).sym.p.filter(q => q.n !== n).map(q => { const [x, y] = P.pinXY(d, p, q.n); return [x - 1.2, y - .3, x + 1.2, y + .3]; })];
  const g = P.labelKind(net), rot = v[0] > 0 ? 0 : v[0] < 0 ? 2 : v[1] < 0 ? 1 : 3; for (const k of g === 'net' ? ['net'] : [g, 'net']) for (const L of [1, 2, 3]) { const e = [a[0] + v[0] * L, a[1] + v[1] * L], l = { x: e[0], y: e[1], net, kind: k, rot: k === 'net' ? rot : 0 }, b = P.labelBox(l); if (k !== 'net' && (k === 'pwr' && v[1] > 0 || k === 'gnd' && v[1] < 0)) continue; if ((k === 'net' && L > 1) || others.some(o => hit(b, o))) { if (k !== 'net' || L < 3) continue; } const len = k === 'net' ? 1 : L, at = [a[0] + v[0] * len, a[1] + v[1] * len]; wire(d, a, at); d.sch.labels.push({ id: P.id(d, 'l'), ...l, x: at[0], y: at[1] }); return; }
}
function join(d, p, n, q, m) { // try a neat wire, else two labels with one name
  const a = P.pinXY(d, p, n), b = P.pinXY(d, q, m), u = outDir(d, p, n), v = outDir(d, q, m), before = P.netlist(d), na = key(before, p, n), nb = key(before, q, m), pinsA = before.nets.get(na)?.pins.length || 1, pinsB = before.nets.get(nb)?.pins.length || 1, a1 = [a[0] + u[0], a[1] + u[1]], b1 = [b[0] + v[0], b[1] + v[1]], mx = Math.round((a1[0] + b1[0]) / 2);
  const paths = [[a, b], [a, a1, [b1[0], a1[1]], b1, b], [a, a1, [a1[0], b1[1]], b1, b], [a, a1, [mx, a1[1]], [mx, b1[1]], b1, b]], boxes = [...d.sch.parts.map(x => P.bodyBox(d, x)), ...d.sch.labels.map(P.labelBox)];
  if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) < 34) for (const path of paths) {
    const sg = path.slice(1).map((x, i) => [path[i], x]).filter(([x, y]) => x[0] !== y[0] || x[1] !== y[1]); if (sg.some(([x, y]) => x[0] !== y[0] && x[1] !== y[1]) || sg.some(([x, y]) => boxes.some(o => hit(segBox(x, y), o)))) continue; if (sg[0][1][0] * u[0] + sg[0][1][1] * u[1] < a[0] * u[0] + a[1] * u[1]) continue;
    const t = JSON.parse(JSON.stringify(d)); sg.forEach(([x, y]) => wire(t, x, y)); const nl = P.netlist(t), k = key(nl, p, n); if (k !== key(nl, q, m) || nl.clash.length || nl.nets.get(k).pins.length !== pinsA + pinsB) continue; sg.forEach(([x, y]) => wire(d, x, y)); return 1;
  }
  return 0;
}
P.tutDo = function (d, c) { // finish the current step
  const T = byId(d.tut.id), step = P.tutorial(d, c).find(s => !s.done), F = P.CDATA?.[T.id]; if (!step) return ''; const role = () => assign(d, T, P.netlist(d));
  if (step.si !== undefined) {
    const s = T.steps[step.si], a0 = role();
    for (const r of s.place || []) if (!a0.m[r] || !role().m[r]) { const [k, x, y, o] = T.parts[r]; const p = P.addPart(d, k, x, y, { ...o }); for (let t = 0; t < 60; t++) { const b = P.partBox(d, p), g = [b[0] - 1, b[1] - 1.5, b[2] + 1, b[3] + 1.5]; if (!d.sch.parts.some(q => q !== p && hit(g, P.partBox(d, q))) && !d.sch.labels.some(l => hit(b, P.labelBox(l)))) break; p.y += 2; } }
    let a = role(); for (const r of s.val || []) if (a.m[r]) a.m[r].val = T.parts[r][3].val; for (const r of s.fp || []) if (a.m[r]) a.m[r].fp = T.parts[r][3].fp; a = role();
    const jobs = []; for (const n in s.net || {}) for (const t of s.net[n]) if (isSup(n) || a.first[n] !== t) for (const q of pinsOf(t)) jobs.push([n, q, a.first[n]]); jobs.sort((x, y) => isSup(x[0]) - isSup(y[0]));
    const blocked = () => { throw Error('Something else is already wired to one of these pins. Undo it with Ctrl+Z, or look at the finished circuit.'); };
    for (const [n, [r, x], f] of jobs) {
      a = role(); if (a.ok(r + '.' + x, n)) continue; const nl = P.netlist(d), p = a.m[r], num = a.num(r, x), mine = key(nl, p, num), here = nl.nets.get(mine); const labs = d.sch.labels.filter(l => l.net === mine);
      if (isSup(n)) { if (labs.length) blocked(); const pt = P.pinXY(d, p, num), near = P.isGnd(n) ? null : nl.pins.filter(z => z.part !== p && nl.pinNet[z.part.id + '.' + z.pin.n] === n).map(z => [Math.abs(z.x - pt[0]) + Math.abs(z.y - pt[1]), z]).filter(z => z[0] < 13).sort((x, y) => x[0] - y[0])[0]; if (!near || !join(d, p, num, near[1].part, near[1].pin.n)) tag(d, p, num, n); continue; }
      const [fr, fx] = pinsOf(f)[0], q = a.m[fr], fnum = a.num(fr, fx), other = key(nl, q, fnum), lo = d.sch.labels.filter(l => l.net === other); if (labs.length && lo.length) blocked(); if (join(d, p, num, q, fnum)) continue;
      const name = labs.length ? mine : lo.length ? other : (() => { let s = n, i = 2; while (d.sch.labels.some(l => l.net === s)) s = n + i++; return s; })(); void here; if (!labs.length) tag(d, p, num, name); if (!lo.length) tag(d, q, fnum, name);
    }
    for (const r of s.nc || []) P.markUnused(d, role().m[r]);
    return 'Done. Have a look at what changed.';
  }
  const a = role(), pos = (r) => { const f = F?.sch.parts.find(p => p.ref === r); return f && F.pcb.fps[f.id]; }, put = r => { const s = pos(r), t = a.m[r] && d.pcb.fps[a.m[r].id]; if (s && t) Object.assign(t, { x: s.x, y: s.y, rot: s.rot, side: s.side }); }, B = T.board;
  if (step.id === 'edge') { B.edge.forEach(put); return 'Placed at the edge.'; }
  if (step.id === 'place') { if (Object.keys(T.parts).some(r => a.m[r] && a.m[r].fp !== F?.sch.parts.find(p => p.ref === r)?.fp) || d.sch.parts.length !== Object.keys(T.parts).length) return 'arrange'; Object.keys(T.parts).forEach(put); return 'Parts placed. Notice how short the grey lines are.'; }
  if (step.id === 'near') { Object.keys(T.parts).forEach(put); return 'Moved everything to the example layout.'; }
  if (step.id === 'holes') { d.pcb.holes = F.pcb.holes.map(h => ({ ...h, id: P.id(d, 'h') })); return 'Four holes added.'; }
  if (step.id === 'text') { d.pcb.texts.push(...F.pcb.texts.map(t => ({ ...t, id: P.id(d, 's') }))); return 'Text added.'; }
  if (step.id === 'width') { for (const n in B.width) { const v = netFor(T, a, n); if (v) d.rules.netW[v] = Math.max(B.width[n], d.rules.netW[v] || 0); } return 'Widths set. New tracks will use them.'; }
  return '';
};
})(typeof globalThis !== 'undefined' ? globalThis : window);

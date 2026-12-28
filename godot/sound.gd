extends Node
# Звук без файлов: мотор, визг шин и удар считаются при запуске.

const RATE := 22050
var engine: AudioStreamPlayer
var tyres: AudioStreamPlayer
var thud: AudioStreamPlayer
var rev := 0.0

func wav(data: PackedFloat32Array, loop: bool) -> AudioStreamWAV:
	var peak := 0.001
	for v in data:
		peak = maxf(peak, absf(v))
	var bytes := PackedByteArray()
	bytes.resize(data.size() * 2)
	for i in data.size():
		bytes.encode_s16(i * 2, int(data[i] / peak * 30000))
	var s := AudioStreamWAV.new()
	s.format = AudioStreamWAV.FORMAT_16_BITS
	s.mix_rate = RATE
	s.data = bytes
	if loop:
		s.loop_mode = AudioStreamWAV.LOOP_FORWARD
		s.loop_end = data.size()
	return s

func player(s: AudioStream) -> AudioStreamPlayer:
	var p := AudioStreamPlayer.new()
	p.stream = s
	p.volume_db = -60
	add_child(p)
	return p

func _ready() -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = 3
	# мотор: четыре неровные вспышки на цикл, ровно целое число циклов для бесшовной петли
	var e := PackedFloat32Array()
	e.resize(RATE)
	var low := 0.0
	for i in RATE:
		var t := float(i) / RATE
		var ph := fposmod(t * 80.0, 1.0)
		var cyl := int(t * 80.0) % 4
		var pulse: float = exp(-ph * 5.0) * [1.0, 0.72, 0.9, 0.64][cyl]
		low = lerpf(low, rng.randf_range(-1, 1), 0.18)
		e[i] = tanh(2.2 * (sin(TAU * 80 * t) * 0.5 + sin(TAU * 40 * t) * 0.35 + sin(TAU * 160 * t) * 0.2 + pulse * 0.9 - 0.35 + low * pulse))
	engine = player(wav(e, true))
	# шины: шум в узкой полосе около 900 Гц
	var q := PackedFloat32Array()
	q.resize(RATE)
	var y1 := 0.0
	var y2 := 0.0
	var k := 2.0 * 0.985 * cos(TAU * 900.0 / RATE)
	for i in RATE:
		var y := k * y1 - 0.985 * 0.985 * y2 + rng.randf_range(-1, 1)
		y2 = y1
		y1 = y
		q[i] = y * (0.8 + 0.2 * sin(TAU * 13.0 * i / RATE))
	for i in 1000:   # склейка концов петли
		q[i] = lerpf(q[RATE - 1000 + i], q[i], i / 1000.0)
	tyres = player(wav(q.slice(0, RATE - 1000), true))
	var h := PackedFloat32Array()
	h.resize(RATE / 3)
	low = 0.0
	for i in h.size():
		var t := float(i) / RATE
		low = lerpf(low, rng.randf_range(-1, 1), 0.12)
		h[i] = (low * 2.0 + sin(TAU * 62 * t)) * exp(-t * 16)
	thud = player(wav(h, false))
	engine.play()
	tyres.play()

func update(dt: float, v: float, gas: float, slide: float, hit: float) -> void:
	# обороты по передачам: растут и падают при переключении
	var speed := absf(v)
	var gears := [0.0, 9.0, 16.0, 24.0, 33.0, 43.0, 60.0]
	var g := 0
	while g < 5 and speed > gears[g + 1]:
		g += 1
	var target := clampf((speed - gears[g]) / (gears[g + 1] - gears[g]), 0, 1) * 0.75 + 0.2 * float(g > 0)
	if slide > 0.2:
		target = 0.65 + 0.3 * gas
	elif speed < 2:
		target = gas * 0.5
	rev = lerpf(rev, target, minf(1, dt * 9))
	engine.pitch_scale = 0.55 + rev * 1.5
	engine.volume_db = linear_to_db(0.22 + 0.3 * gas + 0.12 * rev)
	tyres.volume_db = linear_to_db(clampf((slide - 0.18) * 1.2, 0.0001, 0.4) * clampf(speed / 10.0, 0, 1))
	tyres.pitch_scale = 0.9 + clampf(speed / 60.0, 0, 0.4)
	if hit > 3 and not thud.playing:
		thud.volume_db = linear_to_db(clampf(hit / 20.0, 0.1, 1.0))
		thud.play()

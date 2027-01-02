extends Node
# Звук без файлов: мотор, визг шин и удар считаются при запуске.

const RATE := 22050
var engine: AudioStreamPlayer
var tyres: AudioStreamPlayer
var thud: AudioStreamPlayer
var rev := 0.0
var siren: AudioStreamPlayer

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
		s.loop_end = data.size() - 1     # конец петли включается в проигрывание: size() читает за буфером и роняет игру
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
	# мотор: низкий гул из нескольких гармоник, без искажений и резких щелчков
	var e := PackedFloat32Array()
	e.resize(RATE)
	for i in RATE:
		var t := float(i) / RATE
		var throb := 1.0 + 0.22 * sin(TAU * 27 * t)
		e[i] = throb * (sin(TAU * 54 * t) + 0.6 * sin(TAU * 108 * t + 1.3) + 0.28 * sin(TAU * 162 * t + 0.4)
			+ 0.14 * sin(TAU * 216 * t + 2.1) + 0.06 * sin(TAU * 324 * t))
	engine = player(wav(e, true))
	# шины: мягкое шуршание, без свиста
	var q := PackedFloat32Array()
	q.resize(RATE)
	var a1 := 0.0
	var a2 := 0.0
	var slow := 0.0
	for i in RATE:
		a1 = lerpf(a1, rng.randf_range(-1, 1), 0.2)
		a2 = lerpf(a2, a1, 0.2)
		slow = lerpf(slow, a2, 0.05)
		q[i] = a2 - slow
	for i in 1000:   # склейка концов петли
		q[i] = lerpf(q[RATE - 1000 + i], q[i], i / 1000.0)
	tyres = player(wav(q.slice(0, RATE - 1000), true))
	var h := PackedFloat32Array()
	h.resize(RATE / 3)
	var low := 0.0
	for i in h.size():
		var t := float(i) / RATE
		low = lerpf(low, rng.randf_range(-1, 1), 0.12)
		h[i] = (low * 2.0 + sin(TAU * 62 * t)) * exp(-t * 16)
	thud = player(wav(h, false))
	# сирена: мягкий плавный вой, без резких переключений
	var s := PackedFloat32Array()
	s.resize(int(RATE * 1.6))
	var phase := 0.0
	for i in s.size():
		phase += TAU * (750.0 + 170.0 * sin(TAU * i / s.size())) / RATE
		s[i] = sin(phase) + 0.15 * sin(phase * 2.0)
	siren = player(wav(s, true))
	engine.play()
	tyres.play()

func siren_level(level: float) -> void:
	if level <= 0.0:
		siren.stop()
		return
	if not siren.playing:
		siren.play()
	siren.volume_db = linear_to_db(0.045 * level)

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
	engine.pitch_scale = 0.8 + rev * 1.2
	engine.volume_db = linear_to_db(0.07 + 0.08 * gas + 0.03 * rev)
	tyres.volume_db = linear_to_db(clampf((slide - 0.18) * 0.3, 0.0001, 0.1) * clampf(speed / 10.0, 0, 1))
	tyres.pitch_scale = 0.9 + clampf(speed / 60.0, 0, 0.4)
	if hit > 3 and not thud.playing:
		thud.volume_db = linear_to_db(clampf(hit / 60.0, 0.05, 0.3))
		thud.play()

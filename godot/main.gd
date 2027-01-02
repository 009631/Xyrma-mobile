extends Node3D

const City := preload("res://city.gd")
const Car := preload("res://car.gd")
const Hud := preload("res://hud.gd")
const Sound := preload("res://sound.gd")
const Shapes := preload("res://shapes.gd")
const Traffic := preload("res://traffic.gd")
const Mission := preload("res://mission.gd")
const People := preload("res://people.gd")
const Police := preload("res://police.gd")
const Area := preload("res://area.gd")

var city
var car
var hud
var sound
var traffic
var mission
var people
var police
var cop_hit := 0.0
var cam_hold := false
var me: Node3D          # игрок пешком
var on_foot := false
var parked := Vector2.INF     # где стояла машина до гаража
var foot := Vector2.ZERO
var foot_cam := 1.0
var orbit := 0.0
var tilt := 0.0
var look_wait := 0.0
var near_walls: Array = []
var near_trees: Array = []
var height := 0.0
var rise := 0.0
var face := 0.0
var stride := 0.0
var cam: Camera3D
var yaw := 0.0
var environment: Environment
var slow := 0.0
var turned := 0.0
var last_course := 0.0
var spin := 0.0
var idle := 0.0
var shots := ""
var frame := 0
var next := 0

func _ready() -> void:
	var env := Environment.new()
	var sky := Sky.new()
	var sm := ProceduralSkyMaterial.new()
	sm.sky_top_color = Color(0.2, 0.36, 0.68)
	sm.sky_horizon_color = Color(0.9, 0.55, 0.38)
	sm.ground_horizon_color = Color(0.6, 0.45, 0.4)
	var clouds := FastNoiseLite.new()
	clouds.frequency = 0.008
	clouds.fractal_octaves = 5
	var ct := NoiseTexture2D.new()
	ct.noise = clouds
	ct.width = 1024
	ct.height = 512
	ct.seamless = true
	var ramp := Gradient.new()
	ramp.set_color(0, Color(0, 0, 0))
	ramp.set_color(1, Color(0.8, 0.6, 0.55))
	ramp.set_offset(0, 0.45)
	ct.color_ramp = ramp
	sm.sky_cover = ct
	sky.sky_material = sm
	env.background_mode = Environment.BG_SKY
	env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	env.ambient_light_energy = 0.55
	env.tonemap_mode = Environment.TONE_MAPPER_ACES
	env.tonemap_exposure = 0.8
	env.glow_enabled = false     # на телефоне стоило около 8 FPS
	env.glow_intensity = 0.7
	env.glow_bloom = 0.04
	env.glow_hdr_threshold = 1.0
	environment = env
	env.fog_enabled = true
	env.fog_light_color = Color(0.85, 0.65, 0.55)
	env.fog_density = 0.0022
	env.fog_sky_affect = 0.0
	var we := WorldEnvironment.new()
	we.environment = env
	add_child(we)
	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-24, -58, 0)
	sun.light_color = Color(1.0, 0.86, 0.68)
	sun.light_energy = 1.0
	sun.shadow_enabled = true
	sun.directional_shadow_max_distance = 32
	sun.directional_shadow_mode = DirectionalLight3D.SHADOW_ORTHOGONAL
	sun.shadow_blur = 1.6
	add_child(sun)
	var fill := DirectionalLight3D.new()     # подсветка с теневой стороны
	fill.rotation_degrees = Vector3(-50, 120, 0)
	fill.light_color = Color(0.55, 0.65, 0.95)
	fill.light_energy = 0.45
	fill.sky_mode = DirectionalLight3D.SKY_MODE_LIGHT_ONLY
	add_child(fill)
	city = City.new()
	add_child(city)
	traffic = Traffic.new()
	add_child(traffic)
	mission = Mission.new()
	add_child(mission)
	people = People.new()
	add_child(people)
	police = Police.new()
	add_child(police)
	me = people.figure(Color(0.95, 0.5, 0.1), Color(0.25, 0.34, 0.55))
	me.visible = false
	add_child(me)
	car = Car.new()
	add_child(car)
	car.pos = Vector2(-60, 0)
	add_child(car.skids())
	add_child(car.smoke_node())
	sound = Sound.new()
	add_child(sound)
	cam = Camera3D.new()
	cam.fov = 68
	cam.far = 700
	add_child(cam)
	var layer := CanvasLayer.new()
	add_child(layer)
	hud = Hud.new()
	hud.set_anchors_preset(Control.PRESET_FULL_RECT)
	hud.mouse_filter = Control.MOUSE_FILTER_IGNORE
	layer.add_child(hud)
	var f := FileAccess.open("user://best.txt", FileAccess.READ)
	if f:
		hud.best = f.get_as_text().to_int()
	hud.bank = hud.best     # прежний рекорд идёт в счёт первой покупки
	var g := FileAccess.open("user://garage.json", FileAccess.READ)
	if g:
		var d = JSON.parse_string(g.get_as_text())
		if d is Dictionary:
			hud.bank = int(d.bank)
			hud.current = int(d.current)
			hud.paint = int(d.paint)
			hud.owned = d.owned.map(func(x): return int(x))
			hud.slider = d.get("slider", true)
			for key in d.get("tune", {}):
				hud.tune[key] = int(d.tune[key])
	car.tune = hud.tune
	car.build(hud.current, Shapes.COLORS[hud.paint])
	police.walls = city.boxes
	hud.changed.connect(on_garage)
	hud.door.connect(on_door)
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--shots="):
			shots = arg.substr(8)
	follow(1.0)

func on_garage() -> void:
	if hud.garage:
		bank_combo()
		car.build(hud.shown, Shapes.COLORS[hud.paint])
		if parked == Vector2.INF:
			parked = car.pos
			car.pos = Vector2.ZERO
			car.position = Vector3.ZERO
		car.puffs.visible_instance_count = 0
		sound.update(1.0, 0, 0, 0, 0)
		sound.siren_level(0.0)
		car.rotation = Vector3(0, -car.a, 0)
	else:
		car.build(hud.current, Shapes.COLORS[hud.paint])
		car.puffs.visible_instance_count = -1
		if parked != Vector2.INF:
			car.pos = parked
			car.position = Vector3(parked.x, 0, parked.y)
			parked = Vector2.INF
		car.v = 0.0
		car.vl = 0.0
		car.drifting = false
		yaw = car.a
	save_garage()

func save_garage() -> void:
	var g := FileAccess.open("user://garage.json", FileAccess.WRITE)
	if g:
		g.store_string(JSON.stringify({"bank": hud.bank, "current": hud.current, "paint": hud.paint, "owned": hud.owned, "tune": hud.tune, "slider": hud.slider}))

func bank_combo() -> void:
	if hud.combo <= 0:
		return
	hud.score += int(hud.combo)
	hud.bank += int(hud.combo)
	hud.combo = 0.0
	if hud.score > hud.best:
		hud.best = hud.score
		var f := FileAccess.open("user://best.txt", FileAccess.WRITE)
		if f:
			f.store_string(str(hud.best))
	save_garage()

func key(k: Key) -> bool:
	return Input.is_physical_key_pressed(k)

func _physics_process(dt: float) -> void:
	if hud.garage:     # пауза: камера облетает машину
		spin += dt * 0.6
		if shots != "":
			frame += 1
		var at: Vector3 = car.position
		cam.position = at + Vector3(cos(spin) * 6.0, 1.9, sin(spin) * 6.0)
		cam.look_at(at + Vector3(0, 0.55, 0))
		return
	var st := float(hud.down("right") or key(KEY_D) or key(KEY_RIGHT)) - float(hud.down("left") or key(KEY_A) or key(KEY_LEFT))
	if hud.slider and hud.axis() != 0:
		st = hud.axis()
	var gas := maxf(hud.gas(), float(key(KEY_W) or key(KEY_UP)))
	var brake := float(hud.down("brake") or key(KEY_S) or key(KEY_DOWN))
	var hand: bool = hud.down("hand") or key(KEY_SPACE)
	if shots != "" and OS.get_cmdline_user_args().has("--garage") and frame == 5:
		hud.bank = 4000
		hud.tap_garage(Vector2.ZERO)
		hud.bank = 40000
		hud.tap_garage(hud.tune_rect(2).get_center())
		hud.garage = true
		hud.shown = 1
		hud.changed.emit()
		frame = 6
		return
	if shots != "" and OS.get_cmdline_user_args().has("--foot"):
		frame += 1
		if frame == 5:
			on_door()
		st = 0.0
		hud.stick = Vector2(0, 1 if frame > 40 and frame < 90 else 0)
	elif shots != "":   # проверочный заезд: разгон, дрифт вправо, перекладка влево
		frame += 1
		gas = 1.0
		st = 0.0 if frame < 110 else (1.0 if frame < 200 else -1.0)
		hand = frame >= 110 and frame < 135
		if frame % 30 == 0:
			print("t=%d v=%.1f beta=%.2f drift=%s pos=%v" % [frame, car.v, car.beta, car.drifting, car.pos])
	if on_foot:
		var move: Vector2 = hud.stick
		var keys := Vector2(st, gas - brake)
		if keys != Vector2.ZERO:
			move = keys.limit_length(1.0)
		walk(dt, move, hud.down("jump") or key(KEY_SPACE))
		st = 0.0
		gas = 0.0
		brake = 0.0
		hand = true      # пустая машина стоит
	car.drive(dt, st, gas, brake, hand)
	car.v -= car.slope * 5.0 * dt * float(not on_foot)     # в горку тяжелее
	var hit: float = car.collide(city.boxes)
	traffic.step(dt, car.pos)
	var crash: float = traffic.bump(car)
	hit = maxf(hit, crash)
	if crash > 6.0 and not on_foot and police.offense(0.6):
		wanted_start()
	if city.knock(dt, car.pos, car.a, Vector2(car.v, car.vl).length()):
		car.v *= 0.9
		hit = maxf(hit, 4.0)
	car.animate(dt, gas, brake)
	car.mark()
	car.smoke_step(dt)
	var reward: int = mission.step(dt, car.pos, hud.gained)
	hud.gained = 0.0
	if reward > 0:
		hud.bank += reward
		save_garage()
	hud.task = mission.info(car.pos)
	hud.note = mission.message if mission.message_time > 0 else ""
	var to: Vector2 = mission.target - car.pos
	hud.arrow = angle_difference(yaw, to.angle()) if to.length() > mission.radius else INF
	if people.walls.is_empty():
		people.walls = city.boxes
	var speed_now := Vector2(car.v, car.vl).length()
	if people.step(dt, car.pos, speed_now, car.a if car.v >= 0 else car.a + PI, foot if on_foot else Vector2.INF):
		car.v *= 0.93
		sound.update(dt, car.v, gas, 0.0, 6.0)
		if police.offense(1.0):
			wanted_start()
	chase(dt, speed_now)
	hud.foot = on_foot
	hud.can_door = me.position.distance_to(car.position) < 4.0 if on_foot else absf(car.v) < 3.0
	hud.map_me = foot if on_foot else car.pos
	hud.map_dir = face if on_foot else car.a
	hud.map_goal = mission.target
	hud.goal_color = Color(mission.beam_mat.albedo_color, 1.0)
	hud.map_cars = traffic.cars.map(func(c): return c.pos)
	hud.map_car = car.pos
	if on_foot:
		to = mission.target - foot
		hud.arrow = angle_difference(yaw, to.angle())
	follow(dt)
	sound.update(dt, car.v, gas, absf(car.beta) if car.drifting else 0.0, maxf(hit, cop_hit))
	score(dt, hit)

func wanted_start() -> void:
	mission.say("Полиция! Оторвись и спрячься")

# погоня: шаг полиции, награда за отрыв, штраф за арест, сирена и экран
func chase(dt: float, car_speed: float) -> void:
	var who: Vector2 = foot if on_foot else car.pos
	var speed: float = 0.0 if on_foot else car_speed
	var r: Dictionary = police.step(dt, car, who, speed, on_foot, traffic.cars)
	cop_hit = r.hit
	var level: int = police.stars
	if r.event == "star":
		if r.stars == 1:
			wanted_start()
		else:
			mission.say("Розыск усилен: %d звезды" % r.stars)
	elif r.event == "escape":
		var prize: int = 500 * r.stars
		hud.bank += prize
		mission.say("Оторвался! +%d" % prize)
		save_garage()
	elif r.event == "arrest":
		var fine := mini(hud.bank, 500 * r.stars)
		hud.bank -= fine
		hud.combo = 0.0
		mission.say("Арестован! Штраф %d" % fine)
		car.v = 0.0
		car.vl = 0.0
		car.drifting = false
		save_garage()
	var close := 200.0
	for c in police.cars:
		close = minf(close, c.pos.distance_to(who))
	sound.siren_level(clampf(1.0 - close / 110.0, 0.12, 1.0) if level > 0 else 0.0)
	hud.wanted = level
	hud.escape = police.ESCAPE - police.lost if level > 0 and police.lost > 0.6 else -1.0
	hud.busted = police.busted
	hud.map_police = police.cars.map(func(c): return c.pos)

func score(dt: float, hit: float) -> void:
	if not car.drifting:
		turned = 0.0
	if car.drifting and absf(car.beta) > 0.22 and car.v > 5:
		# больше круга в одну сторону подряд — очков всё меньше
		var turn: float = angle_difference(last_course, car.course)
		if turn * turned < 0 and absf(turn) > 0.004:
			turned = 0.0
		turned += turn
		var fresh := clampf(1.0 - (absf(turned) / TAU - 1.0) * 0.6, 0.1, 1.0)
		if fresh < 0.5:
			mission.say("Крутишься на месте — смени сторону")
		var pts: float = absf(car.beta) * car.v * dt * 8 * fresh * (1.0 + 0.3 * car.tune.drift)
		hud.combo += pts
		hud.gained += pts
		idle = 0.0
		last_course = car.course
	elif hud.combo > 0:
		idle += dt
		if idle > 0.9:
			bank_combo()
	if hit > 5:
		hud.combo = 0.0
	hud.speed = int(Vector2(car.v, car.vl).length() * 3.6)
	hud.fps = int(Engine.get_frames_per_second())

func on_door() -> void:
	if not on_foot:
		if absf(car.v) >= 3.0:
			return
		on_foot = true
		face = car.a
		yaw = car.a
		height = 0.0
		foot = car.pos + Vector2.from_angle(car.a - PI / 2) * 1.8   # выходим слева
		car.v = 0.0
		car.vl = 0.0
		car.drifting = false
		bank_combo()
	elif foot.distance_to(car.pos) < 4.0:
		on_foot = false
		yaw = car.a
		orbit = 0.0
		tilt = 0.0
	me.visible = on_foot
	me.position = Vector3(foot.x, Area.height(foot), foot.y)

func walk(dt: float, move: Vector2, jump: bool) -> void:
	# идём туда, куда отклонён джойстик, относительно камеры
	var amount := move.length() if move.length() > 0.15 else 0.0
	var speed := 0.0
	if amount > 0:
		face = lerp_angle(face, yaw + atan2(move.x, move.y), minf(1.0, dt * 12.0))
		speed = 6.5 if amount > 0.92 else 3.2 * amount
	yaw += move.x * dt * 1.6 * float(amount > 0) + hud.look * 0.006
	hud.look = 0.0
	if jump and height == 0.0:
		rise = 5.6
	rise -= 14.0 * dt
	height = maxf(0.0, height + rise * dt)
	if height == 0.0:
		rise = 0.0
	foot += Vector2.from_angle(face) * speed * dt
	for r in city.boxes:
		var g: Rect2 = r.grow(0.4)
		if g.has_point(foot):
			var push := [Vector2(g.position.x, foot.y), Vector2(g.end.x, foot.y), Vector2(foot.x, g.position.y), Vector2(foot.x, g.end.y)]
			push.sort_custom(func(m, n): return m.distance_squared_to(foot) < n.distance_squared_to(foot))
			foot = push[0]
	if height < 0.7:   # через машину можно перепрыгнуть
		var f := Vector2.from_angle(car.a)
		var near: Vector2 = car.pos + f * clampf((foot - car.pos).dot(f), -1.6, 1.6)
		var d := foot - near
		if d.length() < 1.35:
			foot = near + (d.normalized() if d.length() > 0.01 else f.orthogonal()) * 1.35
		for c in police.cars:
			var pf := Vector2.from_angle(c.a)
			var n3: Vector2 = c.pos + pf * clampf((foot - c.pos).dot(pf), -1.6, 1.6)
			if foot.distance_to(n3) < 1.35:
				foot = n3 + (foot - n3).normalized() * 1.35
		for c in traffic.cars:
			var cp: Vector2 = c.pos + c.off
			var cf := Vector2.from_angle(c.a + c.turn)
			var n2: Vector2 = cp + cf * clampf((foot - cp).dot(cf), -1.6, 1.6)
			if foot.distance_to(n2) < 1.35:
				foot = n2 + (foot - n2).normalized() * 1.35
	stride += dt * speed * 3.0
	me.position = Vector3(foot.x, Area.height(foot) + height, foot.y)
	me.rotation.y = -face
	people.pose(me, stride, 1.0 if height > 0 else (0.7 if speed != 0 else 0.0))

func view_blocked(p: Vector2, who: Vector2) -> bool:
	for r in near_walls:
		if r.grow(0.35).has_point(p):
			return true
	for t in near_trees:
		var d: float = p.distance_to(t.at)
		if d < 2.0 and who.distance_to(t.at) > 2.0:
			return true
	return false

func follow(dt: float) -> void:
	if on_foot:
		var behind := Vector3(cos(yaw), 0, sin(yaw))
		var at := Vector3(me.position.x, Area.height(foot) + height * 0.4, me.position.z)
		var head := at + Vector3(0, 1.6, 0)
		var full := at - behind * 4.6 + Vector3(0, 2.6, 0)
		# идём от головы к камере и останавливаемся перед стеной или кроной
		var k := 1.0
		# проверяем только то, что рядом, иначе кадры проседают
		var here := Vector2(at.x, at.z)
		var reach := Rect2(here - Vector2(6, 6), Vector2(12, 12))
		near_walls = city.tall.filter(func(r): return r.intersects(reach))
		near_trees = city.trees.filter(func(t): return here.distance_squared_to(t.at) < 64.0)
		for i in range(1, 25):
			var p := head.lerp(full, i / 24.0)
			if view_blocked(Vector2(p.x, p.z), Vector2(at.x, at.z)):
				k = (i - 1) / 24.0
				break
		foot_cam = k if k < foot_cam else lerpf(foot_cam, k, minf(1.0, dt * 3.0))
		var eye := head.lerp(full, foot_cam) + Vector3(0, (1.0 - foot_cam) * 2.2, 0)
		cam.position = eye
		cam.look_at(at + behind * 1.5 + Vector3(0, 1.4, 0))
		return
	# камера как в GTA V: смотрит по направлению движения, пальцем можно оглядеться,
	# через пару секунд сама возвращается за машину
	var speed := Vector2(car.v, car.vl).length()
	var target := yaw
	if speed > 7.0:
		target = lerp_angle(car.a, car.course, 0.75) if car.v > 0 and not car.spinning else car.course
	elif not car.spinning and not cam_hold and car.v >= -0.5:
		target = car.a
	# остановился после скольжения боком - камера не облетает стоящую машину, пока не тронешься
	if car.spinning:
		cam_hold = true
	elif speed > 2.5:
		cam_hold = false
	yaw = lerp_angle(yaw, target, 1.0 - exp(-dt * lerpf(2.5, 5.0, clampf(speed / 30.0, 0, 1))))
	if hud.look != 0.0 or hud.look_y != 0.0:
		orbit = wrapf(orbit + hud.look * 0.007, -PI, PI)
		tilt = clampf(tilt + hud.look_y * 0.012, -0.8, 3.0)
		hud.look = 0.0
		hud.look_y = 0.0
		look_wait = 1.8
	if hud.look_finger < 0:
		look_wait -= dt
		if look_wait <= 0.0:
			orbit = lerp_angle(orbit, 0.0, 1.0 - exp(-dt * 3.0))
			tilt = lerpf(tilt, 0.0, 1.0 - exp(-dt * 3.0))
	var back := Vector3(cos(yaw + orbit), 0, sin(yaw + orbit))
	var at: Vector3 = car.position
	var far := 6.2 + clampf(speed / 45.0, 0, 1) * 1.0
	var eye := at - back * far + Vector3(0, 2.2 + tilt, 0)
	# камера не заходит в стены
	for i in range(1, 11):
		var p := at.lerp(eye, i / 10.0)
		var blocked := false
		for r in city.tall:
			if r.grow(1.1).has_point(Vector2(p.x, p.z)) and r.size.x > 2 and r.size.y > 2:
				blocked = true
		if blocked:
			eye = at.lerp(eye, (i - 1) / 10.0) + Vector3(0, 1.5, 0)
			break
	for r in city.tall:
		var g: Rect2 = r.grow(1.3)
		var p := Vector2(eye.x, eye.z)
		if r.size.x > 2 and r.size.y > 2 and g.has_point(p):
			var push := [Vector2(g.position.x, p.y), Vector2(g.end.x, p.y), Vector2(p.x, g.position.y), Vector2(p.x, g.end.y)]
			push.sort_custom(func(m, n): return m.distance_squared_to(p) < n.distance_squared_to(p))
			eye.x = push[0].x
			eye.z = push[0].y
	eye.y = maxf(eye.y, Area.height(Vector2(eye.x, eye.z)) + 1.6)     # не под дорогу
	cam.fov = lerpf(cam.fov, 66.0 + clampf(absf(car.v) / 45.0, 0, 1) * 12.0, minf(1.0, dt * 3.0))
	cam.position = eye
	cam.look_at(at + back * 2.2 + Vector3(0, 1.15, 0))
	if OS.get_cmdline_user_args().has("--orbit"):
		cam.position = at + Vector3(cos(frame * 0.05), 0.35, sin(frame * 0.05)) * 5.0
		cam.look_at(at + Vector3(0, 0.6, 0))

func _process(dt: float) -> void:
	if shots == "" and environment.glow_enabled and Time.get_ticks_msec() > 6000:
		slow = slow + dt if Engine.get_frames_per_second() < 27 else 0.0
		if slow > 4.0:
			environment.glow_enabled = false
	if shots != "" and next < 3 and frame >= [20, 180, 290][next]:
		var n: int = [20, 180, 290][next]
		next += 1
		await RenderingServer.frame_post_draw
		get_viewport().get_texture().get_image().save_png("%s/%d.png" % [shots, n])
	if shots != "" and frame > 320:
		get_tree().quit()

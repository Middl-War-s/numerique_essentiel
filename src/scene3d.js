// Mode riche (niveaux lourds) : vraie scène 3D Three.js.
// Dunes en relief éclairées par le soleil, ciel dynamique, sable en suspension,
// photo du lieu posée sur un panorama courbe autour du visiteur.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Color, FogExp2, SRGBColorSpace,
  ACESFilmicToneMapping, Vector3, SphereGeometry, PlaneGeometry, CylinderGeometry,
  ShaderMaterial, MeshStandardMaterial, Mesh, BackSide, DoubleSide, DirectionalLight,
  HemisphereLight, Texture, BufferGeometry, Float32BufferAttribute, Points,
  AdditiveBlending, LinearFilter,
} from 'three';

const R = 10; // rayon du panorama photo

export function create(canvas, img, P, view) {
  const r = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
  r.toneMapping = ACESFilmicToneMapping;
  r.toneMappingExposure = 1.05;
  r.outputColorSpace = SRGBColorSpace;

  const sky = new Color().setRGB(...P.sky, SRGBColorSpace);
  const ground = new Color().setRGB(...P.ground, SRGBColorSpace);
  const horizon = ground.clone().lerp(new Color(1, 1, 1), 0.35).lerp(sky, 0.3);
  const sunDir = new Vector3(0.7, 0.2, -0.7).normalize();

  const sc = new Scene();
  sc.fog = new FogExp2(horizon, 0.006);
  const cam = new PerspectiveCamera(view.fov, 1, 0.1, 1200);
  cam.rotation.order = 'YXZ';

  // Ciel : dégradé + halo du soleil
  sc.add(new Mesh(new SphereGeometry(900, 32, 16), new ShaderMaterial({
    side: BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: sky }, hor: { value: horizon }, sun: { value: sunDir } },
    vertexShader: 'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform vec3 top,hor,sun;varying vec3 v;void main(){
      float k=max(dot(normalize(v),sun),0.);
      vec3 c=mix(hor,top,smoothstep(-.05,.55,v.y));
      c+=vec3(1.,.78,.5)*(pow(k,400.)*3.+pow(k,8.)*.35);
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`,
  })));

  // Lumière naturelle : soleil chaud rasant + lumière du ciel
  const sun = new DirectionalLight(0xffd2a0, 2.6);
  sun.position.copy(sunDir).multiplyScalar(100);
  sc.add(sun, new HemisphereLight(sky, ground, 0.9));

  // Dunes : terrain en relief (houle de sable), plus calme près du visiteur
  const g = new PlaneGeometry(900, 900, 220, 220);
  g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), d = Math.hypot(x, z);
    const h = Math.sin(x * 0.045 + Math.sin(z * 0.03) * 2.2) * 3.2
      + Math.sin(z * 0.08 + x * 0.02) * 1.4 + Math.sin((x + z) * 0.17) * 0.35;
    pos.setY(i, h * Math.min(1, Math.max(0, (d - 14) / 40)));
  }
  g.computeVertexNormals();
  const dunes = new Mesh(g, new MeshStandardMaterial({ color: ground, roughness: 0.95, metalness: 0 }));
  dunes.position.y = -12;
  sc.add(dunes);

  // Photo du lieu sur un panorama courbe, bords fondus dans le paysage
  const tex = new Texture(img);
  tex.colorSpace = SRGBColorSpace;
  tex.minFilter = LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  const H = (R * P.tw) / P.asp;
  const photo = new Mesh(
    new CylinderGeometry(R, R, H, 96, 1, true, Math.PI - P.tw / 2, P.tw),
    new ShaderMaterial({
      side: DoubleSide, transparent: true, depthWrite: false, fog: false,
      uniforms: { map: { value: tex }, tw: { value: P.tw }, h: { value: H }, t: { value: 0 } },
      vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform sampler2D map;uniform float tw,h,t;varying vec3 p;void main(){
        vec2 u=vec2(atan(p.x,-p.z)/tw+.5,.5+p.y/h);
        float m=smoothstep(0.,.1,u.x)*(1.-smoothstep(.9,1.,u.x))*smoothstep(0.,.06,u.y)*(1.-smoothstep(.94,1.,u.y));
        vec3 c=texture2D(map,u).rgb;
        c*=1.+.07*smoothstep(.97,1.,sin(u.x*3.-u.y*2.+t*.35));  // reflet de lumière qui glisse
        gl_FragColor=vec4(c,m);
        #include <colorspace_fragment>
      }`,
    }),
  );
  photo.renderOrder = 1;
  sc.add(photo);

  // Sable en suspension porté par le vent
  const N = 2200, a = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    a[i * 3] = Math.random() * 120 - 60;
    a[i * 3 + 1] = Math.random() * 18 - 12;
    a[i * 3 + 2] = Math.random() * 120 - 60;
  }
  const pg = new BufferGeometry();
  pg.setAttribute('position', new Float32BufferAttribute(a, 3));
  const pm = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    uniforms: { t: { value: 0 }, c: { value: ground.clone().lerp(new Color(1, 0.9, 0.75), 0.5) } },
    vertexShader: `uniform float t;varying float f;void main(){
      vec3 q=position;q.x=mod(q.x+t*2.2+60.,120.)-60.;q.y+=sin(t*.7+q.z)*.4;
      vec4 mv=modelViewMatrix*vec4(q,1.);f=clamp(1.-length(mv.xyz)/60.,0.,1.);
      gl_PointSize=clamp(90./-mv.z,1.,6.);gl_Position=projectionMatrix*mv;}`,
    fragmentShader: 'uniform vec3 c;varying float f;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(c,(.5-d)*f*.9);\n#include <colorspace_fragment>\n}',
  });
  sc.add(new Points(pg, pm));

  return {
    resize(w, h) {
      r.setSize(w, h, false);
      cam.aspect = w / h;
      cam.updateProjectionMatrix();
    },
    frame(t) {
      cam.rotation.y = view.yaw;
      cam.rotation.x = view.pitch;
      if (cam.fov !== view.fov) { cam.fov = view.fov; cam.updateProjectionMatrix(); }
      // léger mouvement de caméra : donne la parallaxe entre photo, sable et dunes
      cam.position.set(Math.sin(t * 0.25) * 0.35, Math.sin(t * 0.4) * 0.15, 0);
      pm.uniforms.t.value = t;
      photo.material.uniforms.t.value = t;
      r.render(sc, cam);
    },
    continuous: true,
  };
}

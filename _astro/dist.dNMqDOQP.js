import{E as e,Ht as t,It as n,J as r,K as i,N as a,Ut as o,i as s,lt as c,mt as l,n as u,ot as d,q as f,r as p,wt as m,z as h}from"./client.DrxX66W8.js";import"./create-stream-client.svelte.BDOMU8kq.js";import{Ar as g,Dr as _,Ga as v,Lt as y,U as b,ar as ee,j as te,no as x,ro as S}from"./three.core.B3xvqeNo.js";import{N as C,S as ne,k as re,w,x as ie}from"./bvh.svelte.BFk9dtZ2.js";var ae=`
  varying vec3 localPosition;
  varying vec4 worldPosition;

  uniform vec3 worldCamProjPosition;
	uniform vec3 worldPlanePosition;
	uniform float fadeDistance;
	uniform bool infiniteGrid;
	uniform bool followCamera;

	uniform int coord0;
	uniform int coord1;
	uniform int coord2;

	void main() {
		localPosition = vec3(
		  position[coord0],
			position[coord1],
			position[coord2]
		);

		if (infiniteGrid) {
		  localPosition *= 1.0 + fadeDistance;
		}

		worldPosition = modelMatrix * vec4(localPosition, 1.0);
		if (followCamera) {
		  worldPosition.xyz += (worldCamProjPosition - worldPlanePosition);
      localPosition = (inverse(modelMatrix) * worldPosition).xyz;
		}

		gl_Position = projectionMatrix * viewMatrix * worldPosition;
	}
`,oe=`
  #define PI 3.141592653589793

	varying vec3 localPosition;
	varying vec4 worldPosition;

	uniform vec3 worldCamProjPosition;
	uniform float cellSize;
	uniform float sectionSize;
	uniform vec3 cellColor;
	uniform vec3 sectionColor;
	uniform float fadeDistance;
	uniform float fadeStrength;
	uniform vec3 fadeOrigin;
	uniform float cellThickness;
	uniform float sectionThickness;
	uniform vec3 backgroundColor;
	uniform float backgroundOpacity;

	uniform bool infiniteGrid;

	uniform int coord0;
	uniform int coord1;
	uniform int coord2;

	// 0 - default; 1 - lines; 2 - circles; 3 - polar
	uniform int gridType;

  // lineGrid coord for lines
	uniform int lineGridCoord;

	// circlegrid max radius
	uniform float circleGridMaxRadius;

	// polar grid dividers
	uniform float polarCellDividers;
	uniform float polarSectionDividers;

	float getSquareGrid(float size, float thickness, vec3 localPos) {
		vec2 coord = localPos.xy / size;

		vec2 grid = abs(fract(coord - 0.5) - 0.5) / fwidth(coord);
		float line = min(grid.x, grid.y) + 1.0 - thickness;

		return 1.0 - min(line, 1.0);
	}

	float getLinesGrid(float size, float thickness, vec3 localPos) {
		float coord = localPos[lineGridCoord] / size;
		float line = abs(fract(coord - 0.5) - 0.5) / fwidth(coord) - thickness * 0.2;

		return 1.0 - min(line, 1.0);
	}

	float getRadiusMask(float radius) {
		if (infiniteGrid || circleGridMaxRadius <= 0.0) {
			return 1.0;
		}

		float width = max(fwidth(radius), 0.0001);
		return 1.0 - smoothstep(circleGridMaxRadius, circleGridMaxRadius + width, radius);
	}

	float getPolarDividerMask(float radius) {
		if (infiniteGrid || circleGridMaxRadius <= 0.0) {
			return 1.0;
		}

		float width = max(fwidth(radius), 0.0001);
		return 1.0 - smoothstep(circleGridMaxRadius - width, circleGridMaxRadius, radius);
	}

	float getCirclesGrid(float size, float thickness, float radius) {
		float coord = radius / size;
		float line = abs(fract(coord - 0.5) - 0.5) / fwidth(coord) - thickness * 0.2;

		return 1.0 - min(line, 1.0);
	}

	float getPolarGrid(float size, float thickness, float polarDividers, vec3 localPos, float radius) {
		if (polarDividers <= 0.0) {
			return getCirclesGrid(size, thickness, radius);
		}

		float rad = radius / size;
		vec2 coord = vec2(rad, atan(localPos.x, localPos.y) * polarDividers / PI) ;

		vec2 wrapped = vec2(coord.x, fract(coord.y / (2.0 * polarDividers)) * (2.0 * polarDividers));
		vec2 coordWidth = fwidth(coord);
		vec2 wrappedWidth = fwidth(wrapped);
		vec2 width = (coord.y < -polarDividers * 0.5 || coord.y > polarDividers * 0.5 ? wrappedWidth : coordWidth) * (1.+thickness*0.25);

		// Compute anti-aliased world-space grid lines
		vec2 grid = abs(fract(coord - 0.5) - 0.5) / width;
		float circle = 1.0 - min(grid.x, 1.0);
		float divider = 1.0 - min(grid.y, 1.0);

		return max(circle, divider * getPolarDividerMask(radius));
	}

	void main() {
		float g1 = 0.0;
		float g2 = 0.0;

		vec3 localPos = vec3(localPosition[coord0], localPosition[coord1], localPosition[coord2]);
		float radiusMask = 1.0;

		if (gridType == 0) {
			g1 = getSquareGrid(cellSize, cellThickness, localPos);
			g2 = getSquareGrid(sectionSize, sectionThickness, localPos);

		} else if (gridType == 1) {
			g1 = getLinesGrid(cellSize, cellThickness, localPos);
			g2 = getLinesGrid(sectionSize, sectionThickness, localPos);

		} else if (gridType == 2) {
			float radius = length(localPos.xy);
			g1 = getCirclesGrid(cellSize, cellThickness, radius);
			g2 = getCirclesGrid(sectionSize, sectionThickness, radius);
			radiusMask = getRadiusMask(radius);

		} else if (gridType == 3) {
			float radius = length(localPos.xy);
			g1 = getPolarGrid(cellSize, cellThickness, polarCellDividers, localPos, radius);
			g2 = getPolarGrid(sectionSize, sectionThickness, polarSectionDividers, localPos, radius);
			radiusMask = getRadiusMask(radius);
		}

		float dist = distance(fadeOrigin, worldPosition.xyz);
		float d = 1.0 - min(dist / fadeDistance, 1.0);
		float fadeFactor = pow(d, fadeStrength) * 0.95;

		vec3 color = mix(cellColor, sectionColor, min(1.0, sectionThickness * g2));

		if (backgroundOpacity > 0.0) {
			float linesAlpha = clamp((g1 + g2) * fadeFactor, 0.0,1.0);
			vec3 finalColor = mix(backgroundColor, color, linesAlpha);
			float blendedAlpha = max(linesAlpha, backgroundOpacity * fadeFactor);
			gl_FragColor = vec4(finalColor, blendedAlpha);

		} else {
			gl_FragColor = vec4(color, (g1 + g2) * pow(d, fadeStrength));
			gl_FragColor.a = mix(0.75 * gl_FragColor.a, gl_FragColor.a, g2);
		}

		gl_FragColor.a *= radiusMask;

		if (gl_FragColor.a <= 0.0) {
		  discard;
		}

		#include <tonemapping_fragment>
		#include <colorspace_fragment>
	}
`,se=new Set(`$$slots.$$events.$$legacy.cellSize.sectionSize.cellColor.sectionColor.backgroundColor.backgroundOpacity.fadeDistance.fadeStrength.cellThickness.sectionThickness.plane.gridSize.followCamera.infiniteGrid.fadeOrigin.side.depthWrite.type.axis.maxRadius.cellDividers.sectionDividers.ref.children`.split(`.`)),ce=r(`<!> <!>`,1);function T(r,_){o(_,!0);let y=u(_,`cellSize`,3,1),te=u(_,`sectionSize`,3,10),x=u(_,`cellColor`,3,`#000000`),C=u(_,`sectionColor`,3,`#0000ee`),T=u(_,`backgroundColor`,3,`#dadada`),E=u(_,`backgroundOpacity`,3,0),D=u(_,`fadeDistance`,3,100),O=u(_,`fadeStrength`,3,1),k=u(_,`cellThickness`,3,1),A=u(_,`sectionThickness`,3,2),j=u(_,`plane`,3,`xz`),M=u(_,`gridSize`,19,()=>[20,20]),N=u(_,`followCamera`,3,!1),P=u(_,`infiniteGrid`,3,!1),le=u(_,`side`,3,2),ue=u(_,`depthWrite`,3,!1),F=u(_,`type`,3,`grid`),de=u(_,`axis`,3,`x`),I=u(_,`maxRadius`,3,0),L=u(_,`cellDividers`,3,6),R=u(_,`sectionDividers`,3,2),z=u(_,`ref`,15),B=p(_,se),V=new ee,{invalidate:H,camera:U}=ne(),W=new g,G=new S(0,1,0),K=new S(0,0,0),q=new S,J={x:0,y:1,z:2},fe={xz:{axes:`xzy`,normal:[0,1,0]},xy:{axes:`xyz`,normal:[0,0,1]},zy:{axes:`zyx`,normal:[1,0,0]}},Y={grid:0,lines:1,circular:2,polar:3},X={cellSize:new v(1),sectionSize:new v(10),cellColor:new v(new b(`#000000`)),sectionColor:new v(new b(`#0000ee`)),backgroundColor:new v(new b(`#dadada`)),backgroundOpacity:new v(0),fadeDistance:new v(100),fadeStrength:new v(1),fadeOrigin:new v(new S),cellThickness:new v(1),sectionThickness:new v(2),infiniteGrid:new v(!1),followCamera:new v(!1),coord0:new v(0),coord1:new v(2),coord2:new v(1),gridType:new v(Y.grid),lineGridCoord:new v(J.x),circleGridMaxRadius:new v(0),polarCellDividers:new v(6),polarSectionDividers:new v(2),worldCamProjPosition:new v(new S),worldPlanePosition:new v(new S)};m(()=>{let{axes:e,normal:t}=fe[j()],n=e.charAt(0),r=e.charAt(1),i=e.charAt(2);X.coord0.value=J[n],X.coord1.value=J[r],X.coord2.value=J[i],G.set(t[0],t[1],t[2]),H()}),m(()=>{X.cellSize.value=y(),H()}),m(()=>{X.sectionSize.value=te(),H()}),m(()=>{X.cellColor.value.set(x()),H()}),m(()=>{X.sectionColor.value.set(C()),H()}),m(()=>{X.backgroundColor.value.set(T()),H()}),m(()=>{X.backgroundOpacity.value=E(),H()}),m(()=>{X.fadeDistance.value=D(),H()}),m(()=>{X.fadeStrength.value=O(),H()}),m(()=>{_.fadeOrigin&&(re(_.fadeOrigin,`Vector3`)?X.fadeOrigin.value.copy(_.fadeOrigin):X.fadeOrigin.value.fromArray(_.fadeOrigin)),H()}),m(()=>{X.cellThickness.value=k(),H()}),m(()=>{X.sectionThickness.value=A(),H()}),m(()=>{X.followCamera.value=N(),H()}),m(()=>{X.infiniteGrid.value=P(),H()}),m(()=>{X.gridType.value=Y[F()],X.lineGridCoord.value=J[de()],X.circleGridMaxRadius.value=I(),X.polarCellDividers.value=L(),X.polarSectionDividers.value=R(),H()}),ie(()=>{W.setFromNormalAndCoplanarPoint(G,K).applyMatrix4(V.matrixWorld);let e=V.material,t=e.uniforms.worldCamProjPosition,n=e.uniforms.worldPlanePosition,r=e.uniforms.fadeOrigin,i=W.projectPoint(U.current.getWorldPosition(q),t.value);_.fadeOrigin||r.value.copy(i),N()&&n.value.set(0,0,0).applyMatrix4(V.matrixWorld)},{autoInvalidate:!1,running:()=>N()||!_.fadeOrigin}),w(r,s({get is(){return V},frustumCulled:!1},()=>B,{get ref(){return z()},set ref(e){z(e)},children:(t,r)=>{var o=ce(),s=d(o);e(s,()=>w.ShaderMaterial,(e,t)=>{t(e,{get fragmentShader(){return oe},get vertexShader(){return ae},get uniforms(){return X},transparent:!0,get depthWrite(){return ue()},polygonOffset:!0,polygonOffsetFactor:1,polygonOffsetUnits:1,get side(){return le()}})});var u=c(s,2),p=e=>{var t=f(),n=d(t);h(n,()=>_.children,()=>({ref:V})),i(e,t)},m=t=>{var r=f(),a=d(r);{let t=n(()=>typeof M()==`number`?[M(),M()]:M());e(a,()=>w.PlaneGeometry,(e,n)=>{n(e,{get args(){return l(t)}})})}i(t,r)};a(u,e=>{_.children?e(p):e(m,-1)}),i(t,o)},$$slots:{default:!0}})),t()}C.shadowmap_pars_fragment.includes(`unpackRGBAToDepth`),`${C.logdepthbuf_pars_vertex}${C.fog_pars_vertex}${C.logdepthbuf_vertex}${C.fog_vertex}`,`${C.tonemapping_fragment}${C.colorspace_fragment}`,`${C.tonemapping_fragment}${C.colorspace_fragment}`,`${C.tonemapping_fragment}${C.colorspace_fragment}`;var E=[];for(let e=0;e<256;e++)E[e]=(e<16?`0`:``)+e.toString(16);new _(-1,1,1,-1,0,1),new class extends te{constructor(){super(),this.setAttribute(`position`,new y([-1,3,0,-1,-1,0,3,-1,0],3)),this.setAttribute(`uv`,new y([0,2,0,0,2,0],2))}};var D={exports:{}};D.exports=O,D.exports.default=O;function O(e,t,n){n||=2;var r=t&&t.length,i=r?t[0]*n:e.length,a=k(e,0,i,n,!0),o=[];if(!a||a.next===a.prev)return o;var s,c,l,u,d,f,p;if(r&&(a=ue(e,t,a,n)),e.length>80*n){s=l=e[0],c=u=e[1];for(var m=n;m<i;m+=n)d=e[m],f=e[m+1],d<s&&(s=d),f<c&&(c=f),d>l&&(l=d),f>u&&(u=f);p=Math.max(l-s,u-c),p=p===0?0:32767/p}return j(a,o,n,s,c,p,0),o}function k(e,t,n,r,i){var a,o;if(i===$(e,t,n,r)>0)for(a=t;a<n;a+=r)o=me(a,e[a],e[a+1],o);else for(a=n-r;a>=t;a-=r)o=me(a,e[a],e[a+1],o);return o&&G(o,o.next)&&(Z(o),o=o.next),o}function A(e,t){if(!e)return e;t||=e;var n=e,r;do if(r=!1,!n.steiner&&(G(n,n.next)||W(n.prev,n,n.next)===0)){if(Z(n),n=t=n.prev,n===n.next)break;r=!0}else n=n.next;while(r||n!==t);return t}function j(e,t,n,r,i,a,o){if(e){!o&&a&&R(e,r,i,a);for(var s=e,c,l;e.prev!==e.next;)if(c=e.prev,l=e.next,a?N(e,r,i,a):M(e))t.push(c.i/n|0),t.push(e.i/n|0),t.push(l.i/n|0),Z(e),e=l.next,s=l.next;else if(e=l,e===s){o?o===1?(e=P(A(e),t,n),j(e,t,n,r,i,a,2)):o===2&&le(e,t,n,r,i,a):j(A(e),t,n,r,i,a,1);break}}}function M(e){var t=e.prev,n=e,r=e.next;if(W(t,n,r)>=0)return!1;for(var i=t.x,a=n.x,o=r.x,s=t.y,c=n.y,l=r.y,u=i<a?i<o?i:o:a<o?a:o,d=s<c?s<l?s:l:c<l?c:l,f=i>a?i>o?i:o:a>o?a:o,p=s>c?s>l?s:l:c>l?c:l,m=r.next;m!==t;){if(m.x>=u&&m.x<=f&&m.y>=d&&m.y<=p&&H(i,s,a,c,o,l,m.x,m.y)&&W(m.prev,m,m.next)>=0)return!1;m=m.next}return!0}function N(e,t,n,r){var i=e.prev,a=e,o=e.next;if(W(i,a,o)>=0)return!1;for(var s=i.x,c=a.x,l=o.x,u=i.y,d=a.y,f=o.y,p=s<c?s<l?s:l:c<l?c:l,m=u<d?u<f?u:f:d<f?d:f,h=s>c?s>l?s:l:c>l?c:l,g=u>d?u>f?u:f:d>f?d:f,_=B(p,m,t,n,r),v=B(h,g,t,n,r),y=e.prevZ,b=e.nextZ;y&&y.z>=_&&b&&b.z<=v;){if(y.x>=p&&y.x<=h&&y.y>=m&&y.y<=g&&y!==i&&y!==o&&H(s,u,c,d,l,f,y.x,y.y)&&W(y.prev,y,y.next)>=0||(y=y.prevZ,b.x>=p&&b.x<=h&&b.y>=m&&b.y<=g&&b!==i&&b!==o&&H(s,u,c,d,l,f,b.x,b.y)&&W(b.prev,b,b.next)>=0))return!1;b=b.nextZ}for(;y&&y.z>=_;){if(y.x>=p&&y.x<=h&&y.y>=m&&y.y<=g&&y!==i&&y!==o&&H(s,u,c,d,l,f,y.x,y.y)&&W(y.prev,y,y.next)>=0)return!1;y=y.prevZ}for(;b&&b.z<=v;){if(b.x>=p&&b.x<=h&&b.y>=m&&b.y<=g&&b!==i&&b!==o&&H(s,u,c,d,l,f,b.x,b.y)&&W(b.prev,b,b.next)>=0)return!1;b=b.nextZ}return!0}function P(e,t,n){var r=e;do{var i=r.prev,a=r.next.next;!G(i,a)&&K(i,r,r.next,a)&&Y(i,a)&&Y(a,i)&&(t.push(i.i/n|0),t.push(r.i/n|0),t.push(a.i/n|0),Z(r),Z(r.next),r=e=a),r=r.next}while(r!==e);return A(r)}function le(e,t,n,r,i,a){var o=e;do{for(var s=o.next.next;s!==o.prev;){if(o.i!==s.i&&U(o,s)){var c=pe(o,s);o=A(o,o.next),c=A(c,c.next),j(o,t,n,r,i,a,0),j(c,t,n,r,i,a,0);return}s=s.next}o=o.next}while(o!==e)}function ue(e,t,n,r){for(var i=[],a=0,o=t.length,s,c,l;a<o;a++)s=t[a]*r,c=a<o-1?t[a+1]*r:e.length,l=k(e,s,c,r,!1),l===l.next&&(l.steiner=!0),i.push(V(l));for(i.sort(F),a=0;a<i.length;a++)n=de(i[a],n);return n}function F(e,t){return e.x-t.x}function de(e,t){var n=I(e,t);if(!n)return t;var r=pe(n,e);return A(r,r.next),A(n,n.next)}function I(e,t){var n=t,r=e.x,i=e.y,a=-1/0,o;do{if(i<=n.y&&i>=n.next.y&&n.next.y!==n.y){var s=n.x+(i-n.y)*(n.next.x-n.x)/(n.next.y-n.y);if(s<=r&&s>a&&(a=s,o=n.x<n.next.x?n:n.next,s===r))return o}n=n.next}while(n!==t);if(!o)return null;var c=o,l=o.x,u=o.y,d=1/0,f;n=o;do r>=n.x&&n.x>=l&&r!==n.x&&H(i<u?r:a,i,l,u,i<u?a:r,i,n.x,n.y)&&(f=Math.abs(i-n.y)/(r-n.x),Y(n,e)&&(f<d||f===d&&(n.x>o.x||n.x===o.x&&L(o,n)))&&(o=n,d=f)),n=n.next;while(n!==c);return o}function L(e,t){return W(e.prev,e,t.prev)<0&&W(t.next,e,e.next)<0}function R(e,t,n,r){var i=e;do i.z===0&&(i.z=B(i.x,i.y,t,n,r)),i.prevZ=i.prev,i.nextZ=i.next,i=i.next;while(i!==e);i.prevZ.nextZ=null,i.prevZ=null,z(i)}function z(e){var t,n,r,i,a,o,s,c,l=1;do{for(n=e,e=null,a=null,o=0;n;){for(o++,r=n,s=0,t=0;t<l&&(s++,r=r.nextZ,r);t++);for(c=l;s>0||c>0&&r;)s!==0&&(c===0||!r||n.z<=r.z)?(i=n,n=n.nextZ,s--):(i=r,r=r.nextZ,c--),a?a.nextZ=i:e=i,i.prevZ=a,a=i;n=r}a.nextZ=null,l*=2}while(o>1);return e}function B(e,t,n,r,i){return e=(e-n)*i|0,t=(t-r)*i|0,e=(e|e<<8)&16711935,e=(e|e<<4)&252645135,e=(e|e<<2)&858993459,e=(e|e<<1)&1431655765,t=(t|t<<8)&16711935,t=(t|t<<4)&252645135,t=(t|t<<2)&858993459,t=(t|t<<1)&1431655765,e|t<<1}function V(e){var t=e,n=e;do(t.x<n.x||t.x===n.x&&t.y<n.y)&&(n=t),t=t.next;while(t!==e);return n}function H(e,t,n,r,i,a,o,s){return(i-o)*(t-s)>=(e-o)*(a-s)&&(e-o)*(r-s)>=(n-o)*(t-s)&&(n-o)*(a-s)>=(i-o)*(r-s)}function U(e,t){return e.next.i!==t.i&&e.prev.i!==t.i&&!fe(e,t)&&(Y(e,t)&&Y(t,e)&&X(e,t)&&(W(e.prev,e,t.prev)||W(e,t.prev,t))||G(e,t)&&W(e.prev,e,e.next)>0&&W(t.prev,t,t.next)>0)}function W(e,t,n){return(t.y-e.y)*(n.x-t.x)-(t.x-e.x)*(n.y-t.y)}function G(e,t){return e.x===t.x&&e.y===t.y}function K(e,t,n,r){var i=J(W(e,t,n)),a=J(W(e,t,r)),o=J(W(n,r,e)),s=J(W(n,r,t));return!!(i!==a&&o!==s||i===0&&q(e,n,t)||a===0&&q(e,r,t)||o===0&&q(n,e,r)||s===0&&q(n,t,r))}function q(e,t,n){return t.x<=Math.max(e.x,n.x)&&t.x>=Math.min(e.x,n.x)&&t.y<=Math.max(e.y,n.y)&&t.y>=Math.min(e.y,n.y)}function J(e){return e>0?1:e<0?-1:0}function fe(e,t){var n=e;do{if(n.i!==e.i&&n.next.i!==e.i&&n.i!==t.i&&n.next.i!==t.i&&K(n,n.next,e,t))return!0;n=n.next}while(n!==e);return!1}function Y(e,t){return W(e.prev,e,e.next)<0?W(e,t,e.next)>=0&&W(e,e.prev,t)>=0:W(e,t,e.prev)<0||W(e,e.next,t)<0}function X(e,t){var n=e,r=!1,i=(e.x+t.x)/2,a=(e.y+t.y)/2;do n.y>a!=n.next.y>a&&n.next.y!==n.y&&i<(n.next.x-n.x)*(a-n.y)/(n.next.y-n.y)+n.x&&(r=!r),n=n.next;while(n!==e);return r}function pe(e,t){var n=new Q(e.i,e.x,e.y),r=new Q(t.i,t.x,t.y),i=e.next,a=t.prev;return e.next=t,t.prev=e,n.next=i,i.prev=n,r.next=n,n.prev=r,a.next=r,r.prev=a,r}function me(e,t,n,r){var i=new Q(e,t,n);return r?(i.next=r.next,i.prev=r,r.next.prev=i,r.next=i):(i.prev=i,i.next=i),i}function Z(e){e.next.prev=e.prev,e.prev.next=e.next,e.prevZ&&(e.prevZ.nextZ=e.nextZ),e.nextZ&&(e.nextZ.prevZ=e.prevZ)}function Q(e,t,n){this.i=e,this.x=t,this.y=n,this.prev=null,this.next=null,this.z=0,this.prevZ=null,this.nextZ=null,this.steiner=!1}O.deviation=function(e,t,n,r){var i=t&&t.length,a=i?t[0]*n:e.length,o=Math.abs($(e,0,a,n));if(i)for(var s=0,c=t.length;s<c;s++){var l=t[s]*n,u=s<c-1?t[s+1]*n:e.length;o-=Math.abs($(e,l,u,n))}var d=0;for(s=0;s<r.length;s+=3){var f=r[s]*n,p=r[s+1]*n,m=r[s+2]*n;d+=Math.abs((e[f]-e[m])*(e[p+1]-e[f+1])-(e[f]-e[p])*(e[m+1]-e[f+1]))}return o===0&&d===0?0:Math.abs((d-o)/o)};function $(e,t,n,r){for(var i=0,a=t,o=n-r;a<n;a+=r)i+=(e[o]-e[a])*(e[a+1]+e[o+1]),o=a;return i}O.flatten=function(e){for(var t=e[0][0].length,n={vertices:[],holes:[],dimensions:t},r=0,i=0;i<e.length;i++){for(var a=0;a<e[i].length;a++)for(var o=0;o<t;o++)n.vertices.push(e[i][a][o]);i>0&&(r+=e[i-1].length,n.holes.push(r))}return n},D.exports,new x,new x;var he;(e=>{function t(t){let n=t.slice();return n.sort(e.POINT_COMPARATOR),e.makeHullPresorted(n)}e.makeHull=t;function n(e){if(e.length<=1)return e.slice();let t=[];for(let n=0;n<e.length;n++){let r=e[n];for(;t.length>=2;){let e=t[t.length-1],n=t[t.length-2];if((e.x-n.x)*(r.y-n.y)>=(e.y-n.y)*(r.x-n.x))t.pop();else break}t.push(r)}t.pop();let n=[];for(let t=e.length-1;t>=0;t--){let r=e[t];for(;n.length>=2;){let e=n[n.length-1],t=n[n.length-2];if((e.x-t.x)*(r.y-t.y)>=(e.y-t.y)*(r.x-t.x))n.pop();else break}n.push(r)}return n.pop(),t.length==1&&n.length==1&&t[0].x==n[0].x&&t[0].y==n[0].y?t:t.concat(n)}e.makeHullPresorted=n;function r(e,t){return e.x<t.x?-1:e.x>t.x?1:e.y<t.y?-1:+(e.y>t.y)}e.POINT_COMPARATOR=r})(he||={});export{T as t};
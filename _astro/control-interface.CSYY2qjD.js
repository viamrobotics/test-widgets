import{F as e,L as t,S as n,ct as r,y as i}from"./create-stream-client.svelte.BDOMU8kq.js";import{$ as a,At as o,C as s,Ct as c,E as l,Ht as u,It as d,J as f,Jt as p,K as m,Kt as h,L as g,Mt as _,N as v,Q as y,Tt as b,Ut as x,X as S,Yt as C,_ as w,at as T,ct as E,i as D,lt as O,mt as k,n as A,ot as j,q as M,r as N,ut as P,vt as F,wt as ee,x as I,y as te}from"./client.DrxX66W8.js";import{n as ne,o as L,s as re,t as ie}from"./WidgetsProvider.DAwQV95z.js";import{A as ae,Ar as oe,Dr as se,E as ce,Fr as le,Ft as ue,Ir as de,Kn as fe,Li as pe,Lt as me,Ma as he,Qi as ge,Qn as _e,U as ve,ar as ye,fa as be,io as R,ir as xe,j as Se,jn as Ce,ka as we,ln as Te,no as z,on as Ee,pn as De,qa as Oe,ro as B,ta as ke,tr as Ae}from"./three.core.B3xvqeNo.js";import{D as je,F as Me,P as Ne,S as Pe,w as V,y as Fe}from"./bvh.svelte.BFk9dtZ2.js";import{n as Ie,r as Le,t as H}from"./length-units.YdWIQaG9.js";import{t as Re}from"./dist.dNMqDOQP.js";import{t as U}from"./theme-color.B1QxOXOq.js";import{t as ze}from"./Folder.Dk-_Kc6r.js";import{t as Be}from"./Panel.B4hVLyxi.js";import{An as Ve,C as He,Ln as Ue,S as We,c as Ge,t as Ke,wn as qe}from"./Section.BTmHIFjn.js";import{t as Je}from"./in-flight-guard.svelte.BYtTEAoG.js";import{t as Ye}from"./ConnectionStatus.C96gcoac.js";import{t as Xe}from"./ControlSection.DVztWNBG.js";import{n as Ze,r as Qe,t as $e}from"./RefetchController.AyNDoWIi.js";import{t as et}from"./NumberField.CZcinvfX.js";import{t as tt}from"./HeldBack.BGd0XJo9.js";import{t as nt}from"./StatusLine.CWNf7_XU.js";import{t as rt}from"./TextField.D9ryQsnT.js";import{t as it}from"./create-resource-mutation.svelte.B4ki-Xdq.js";var W={gridCell:`--color-gray-3`,gridSection:`--color-gray-4`,xAxis:`--color-danger-bright`,yAxis:`--color-success-bright`,zAxis:`--color-info-bright`},at=f(`<div class="flex flex-wrap items-center gap-x-3 gap-y-1"><span class="inline-flex items-center gap-1"><span class="size-2 rounded-full" aria-hidden="true"></span> <span class="text-subtle-1 text-xs">x axis</span></span> <span class="inline-flex items-center gap-1"><span class="size-2 rounded-full" aria-hidden="true"></span> <span class="text-subtle-1 text-xs">y axis</span></span></div>`);function ot(e,t){x(t,!0);var n=at(),r=T(n),i=T(r);let a;p(2),C(r);var o=O(r,2),s=T(o);let l;p(2),C(o),C(n),c(()=>{a=I(i,``,a,{"background-color":`var(${W.xAxis??``})`}),l=I(s,``,l,{"background-color":`var(${W.yAxis??``})`})}),m(e,n),u()}var st=new oe,ct=new pe,G=new z,lt=new B,ut=class extends Fe{constructor(e,t){super(e,t),this.screenSpacePanning=!1,this.mouseButtons={LEFT:_e.PAN,MIDDLE:_e.DOLLY,RIGHT:_e.ROTATE},this.touches={ONE:we.PAN,TWO:we.DOLLY_ROTATE},this._panWorldStart=new B}_handleMouseDownPan(e){if(super._handleMouseDownPan(e),this._panOffset.set(0,0,0),this.screenSpacePanning===!0)return;st.setFromNormalAndCoplanarPoint(this.object.up,this.target);let t=this.domElement.getBoundingClientRect();G.x=(e.clientX-t.left)/t.width*2-1,G.y=-((e.clientY-t.top)/t.height)*2+1,ct.setFromCamera(G,this.object),ct.ray.intersectPlane(st,this._panWorldStart)}_handleMouseMovePan(e){if(this.screenSpacePanning===!0){super._handleMouseMovePan(e);return}let t=this.domElement.getBoundingClientRect();G.x=(e.clientX-t.left)/t.width*2-1,G.y=-((e.clientY-t.top)/t.height)*2+1,ct.setFromCamera(G,this.object),ct.ray.intersectPlane(st,lt)&&(lt.sub(this._panWorldStart),this._panOffset.copy(lt).negate(),this.update())}},dt=`data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAGAAAABgCAMAAADVRocKAAABfVBMVEUAAAD////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////w/VAaAAAAfnRSTlMAAQIDBAUGBwgJCgsMDQ4QEhQVFhcYGRodHyIlKCstLjAxMzQ1ODs8QUJESElNTk9VVltcXmJjZmlqb3B2d3x9gIOEiYqQkZaXmZ2eoqSlqaqrrLGys7e4vr/ExcjLztDS09XW19rb3eDi5efp6+3u7/Dx8/X29/j5+vv8/f5jKYBhAAAAAWJLR0R+P7hBcwAAAlVJREFUGBntwWlTUlEABuAXkczMPVNTo9IE0xQr9wW1RHNDE9fSjMyNTHNLRd7fHsMwBnKBc+49Z6YPPA9ycnKkOZ3Qa3ICWhWfnJZApz6yFzptkUFo5GJUM/SZY9QstCm/YNRlJXQZYswgNLHtMGY3D3q0Ma4VegQYtwgtasKMC9dChzHeGoUGjgPeCjmgXicTeKDeGhOsQrn6CBM1QDUfk4xDscIjJjkuglrdvKMLam3wjk0o1cQUjVBpmimmoFDpGVOcl0GdARrohzpBGti2QZUWGnJDlQUamociVVc0dF0NNbxMYxhK2PeYxr4dKnQwrXaosMK0lqHAkxumFamDdR+YwXtYVvCTGRzeh1VvmdEbWPWZGa3DIiezeA5rJpnFBCwpPmEWpyWwoo9Z9cKKLWYVhAUuCmiGeXMUMAvTyi8o4LISZg1RyCBMsu1QyG4ezGmjoFaYE6CgRZhSE6agcC3MGKOwUZjgOKCwkAPyOinBA3lrlLAKafURymiALB+ljENS4RGlHBdBTjcldUHOBiVtQkoTpTVCxjSlTUFC6RmlnZdB3ACN3Sy5Xsxc0Vg/xAVp5MRXi6jHI79oZNsGUS00sDtUiriHPd9pwA1RC0yx7rEjQd6rpQjvmoegqismu5x/iRTPPl4w2XU1xHiZ5LevBoYejRwyyTCE2PeY4Ef/A6RV8O4bE+zbIaKD/6y/tiEz11KEt9ohYoVxf2aeQkCd74xxyxDhZ0zIWwFBFd4QY/wQYZ8j+bWnEBLueb6Q/OSAkHx/wA1p7oA/Hzk5OTn/p7/SQudi6Kx0wAAAAABJRU5ErkJggg==`,ft=`data:image/png;base64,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`;Me.line={worldUnits:{value:1},linewidth:{value:1},resolution:{value:new z},dashOffset:{value:0},dashScale:{value:1},dashSize:{value:1},gapSize:{value:1}},Ne.line={uniforms:Oe.merge([Me.common,Me.fog,Me.line]),vertexShader:`
		#include <common>
		#include <color_pars_vertex>
		#include <fog_pars_vertex>
		#include <logdepthbuf_pars_vertex>
		#include <clipping_planes_pars_vertex>

		uniform float linewidth;
		uniform vec2 resolution;

		attribute vec3 instanceStart;
		attribute vec3 instanceEnd;

		attribute vec3 instanceColorStart;
		attribute vec3 instanceColorEnd;

		#ifdef WORLD_UNITS

			varying vec4 worldPos;
			varying vec3 worldStart;
			varying vec3 worldEnd;

			#ifdef USE_DASH

				varying vec2 vUv;

			#endif

		#else

			varying vec2 vUv;

		#endif

		#ifdef USE_DASH

			uniform float dashScale;
			attribute float instanceDistanceStart;
			attribute float instanceDistanceEnd;
			varying float vLineDistance;

		#endif

		float trimSegmentAlpha( const in vec4 start, const in vec4 end ) {

			// compute the interpolation factor needed to trim the segment so it terminates
			// between the camera plane and the near plane

			// conservative estimate of the near plane
			float a = projectionMatrix[ 2 ][ 2 ]; // 3nd entry in 3th column
			float b = projectionMatrix[ 3 ][ 2 ]; // 3nd entry in 4th column

			// we need different nearEstimate formula for reversed and default depth buffer
			// a is positive with a reversed depth buffer so it can be used for controlling the code flow
			float nearEstimate = ( a > 0.0 ) ? ( - b / ( a + 1.0 ) ) : ( - 0.5 * b / a );

			return ( nearEstimate - start.z ) / ( end.z - start.z );

		}

		void main() {

			#ifdef USE_COLOR

				vColor.xyz = ( position.y < 0.5 ) ? instanceColorStart : instanceColorEnd;

			#endif

			float aspect = resolution.x / resolution.y;

			// camera space
			vec4 start = modelViewMatrix * vec4( instanceStart, 1.0 );
			vec4 end = modelViewMatrix * vec4( instanceEnd, 1.0 );

			#ifdef USE_DASH

				float lineDistanceStart = dashScale * instanceDistanceStart;
				float lineDistanceEnd = dashScale * instanceDistanceEnd;

			#endif

			#ifdef WORLD_UNITS

				worldStart = start.xyz;
				worldEnd = end.xyz;

			#else

				vUv = uv;

			#endif

			// special case for perspective projection, and segments that terminate either in, or behind, the camera plane
			// clearly the gpu firmware has a way of addressing this issue when projecting into ndc space
			// but we need to perform ndc-space calculations in the shader, so we must address this issue directly
			// perhaps there is a more elegant solution -- WestLangley

			bool perspective = ( projectionMatrix[ 2 ][ 3 ] == - 1.0 ); // 4th entry in the 3rd column

			if ( perspective ) {

				if ( start.z < 0.0 && end.z >= 0.0 ) {

					float alpha = trimSegmentAlpha( start, end );
					end.xyz = mix( start.xyz, end.xyz, alpha );

					#ifdef USE_DASH

						lineDistanceEnd = mix( lineDistanceStart, lineDistanceEnd, alpha );

					#endif

				} else if ( end.z < 0.0 && start.z >= 0.0 ) {

					float alpha = trimSegmentAlpha( end, start );
					start.xyz = mix( end.xyz, start.xyz, alpha );

					#ifdef USE_DASH

						lineDistanceStart = mix( lineDistanceEnd, lineDistanceStart, alpha );

					#endif

				}

			}

			#ifdef USE_DASH

				vLineDistance = ( position.y < 0.5 ) ? lineDistanceStart : lineDistanceEnd;
				vUv = uv;

			#endif

			// clip space
			vec4 clipStart = projectionMatrix * start;
			vec4 clipEnd = projectionMatrix * end;

			// ndc space
			vec3 ndcStart = clipStart.xyz / clipStart.w;
			vec3 ndcEnd = clipEnd.xyz / clipEnd.w;

			// direction
			vec2 dir = ndcEnd.xy - ndcStart.xy;

			// account for clip-space aspect ratio
			dir.x *= aspect;
			dir = normalize( dir );

			#ifdef WORLD_UNITS

				vec3 worldDir = normalize( end.xyz - start.xyz );
				vec3 tmpFwd = perspective ? normalize( mix( start.xyz, end.xyz, 0.5 ) ) : vec3( 0.0, 0.0, - 1.0 );
				vec3 worldUp = normalize( cross( worldDir, tmpFwd ) );
				vec3 worldFwd = cross( worldDir, worldUp );
				worldPos = position.y < 0.5 ? start: end;

				// height offset
				float hw = linewidth * 0.5;
				worldPos.xyz += position.x < 0.0 ? hw * worldUp : - hw * worldUp;

				// don't extend the line if we're rendering dashes because we
				// won't be rendering the endcaps
				#ifndef USE_DASH

					// cap extension
					worldPos.xyz += position.y < 0.5 ? - hw * worldDir : hw * worldDir;

					// add width to the box
					worldPos.xyz += worldFwd * hw;

					// endcaps
					if ( position.y > 1.0 || position.y < 0.0 ) {

						worldPos.xyz -= worldFwd * 2.0 * hw;

					}

				#endif

				// project the worldpos
				vec4 clip = projectionMatrix * worldPos;

				// shift the depth of the projected points so the line
				// segments overlap neatly
				vec3 clipPose = ( position.y < 0.5 ) ? ndcStart : ndcEnd;

				// only shift the depth of vertices in front of the camera (#35137)
				if ( clip.w > 0.0 ) clip.z = clipPose.z * clip.w;

			#else

				vec2 offset = vec2( dir.y, - dir.x );
				// undo aspect ratio adjustment
				dir.x /= aspect;
				offset.x /= aspect;

				// sign flip
				if ( position.x < 0.0 ) offset *= - 1.0;

				// endcaps
				if ( position.y < 0.0 ) {

					offset += - dir;

				} else if ( position.y > 1.0 ) {

					offset += dir;

				}

				// adjust for linewidth
				offset *= linewidth;

				// adjust for clip-space to screen-space conversion // maybe resolution should be based on viewport ...
				offset /= resolution.y;

				// select end
				vec4 clip = ( position.y < 0.5 ) ? clipStart : clipEnd;

				// back to clip space
				offset *= clip.w;

				clip.xy += offset;

			#endif

			gl_Position = clip;

			vec4 mvPosition = ( position.y < 0.5 ) ? start : end; // this is an approximation

			#include <logdepthbuf_vertex>
			#include <clipping_planes_vertex>
			#include <fog_vertex>

		}
		`,fragmentShader:`
		uniform vec3 diffuse;
		uniform float opacity;
		uniform float linewidth;

		#ifdef USE_DASH

			uniform float dashOffset;
			uniform float dashSize;
			uniform float gapSize;

		#endif

		varying float vLineDistance;

		#ifdef WORLD_UNITS

			varying vec4 worldPos;
			varying vec3 worldStart;
			varying vec3 worldEnd;

			#ifdef USE_DASH

				varying vec2 vUv;

			#endif

		#else

			varying vec2 vUv;

		#endif

		#include <common>
		#include <color_pars_fragment>
		#include <fog_pars_fragment>
		#include <logdepthbuf_pars_fragment>
		#include <clipping_planes_pars_fragment>

		vec2 closestLineToLine(vec3 p1, vec3 p2, vec3 p3, vec3 p4) {

			float mua;
			float mub;

			vec3 p13 = p1 - p3;
			vec3 p43 = p4 - p3;

			vec3 p21 = p2 - p1;

			float d1343 = dot( p13, p43 );
			float d4321 = dot( p43, p21 );
			float d1321 = dot( p13, p21 );
			float d4343 = dot( p43, p43 );
			float d2121 = dot( p21, p21 );

			float denom = d2121 * d4343 - d4321 * d4321;

			float numer = d1343 * d4321 - d1321 * d4343;

			mua = numer / denom;
			mua = clamp( mua, 0.0, 1.0 );
			mub = ( d1343 + d4321 * ( mua ) ) / d4343;
			mub = clamp( mub, 0.0, 1.0 );

			return vec2( mua, mub );

		}

		void main() {

			float alpha = opacity;
			vec4 diffuseColor = vec4( diffuse, alpha );

			#include <clipping_planes_fragment>

			#ifdef USE_DASH

				if ( vUv.y < - 1.0 || vUv.y > 1.0 ) discard; // discard endcaps

				if ( mod( vLineDistance + dashOffset, dashSize + gapSize ) > dashSize ) discard; // todo - FIX

			#endif

			#ifdef WORLD_UNITS

				float len;

				if ( isOrthographic ) {

					// View rays are parallel to the z axis so the distance reduces to camera-space XY
					vec2 lineDir = worldEnd.xy - worldStart.xy;
					float t = clamp( dot( worldPos.xy - worldStart.xy, lineDir ) / dot( lineDir, lineDir ), 0.0, 1.0 );
					len = length( worldStart.xy + lineDir * t - worldPos.xy );

				} else {

					// Find the closest points on the view ray and the line segment
					vec3 rayEnd = normalize( worldPos.xyz ) * 1e5;
					vec3 lineDir = worldEnd - worldStart;
					vec2 params = closestLineToLine( worldStart, worldEnd, vec3( 0.0, 0.0, 0.0 ), rayEnd );

					vec3 p1 = worldStart + lineDir * params.x;
					vec3 p2 = rayEnd * params.y;
					vec3 delta = p1 - p2;
					len = length( delta );

				}

				float norm = len / linewidth;

				#ifndef USE_DASH

					#ifdef USE_ALPHA_TO_COVERAGE

						float dnorm = fwidth( norm );
						alpha = 1.0 - smoothstep( 0.5 - dnorm, 0.5 + dnorm, norm );

					#else

						if ( norm > 0.5 ) {

							discard;

						}

					#endif

				#endif

			#else

				#ifdef USE_ALPHA_TO_COVERAGE

					// artifacts appear on some hardware if a derivative is taken within a conditional
					float a = vUv.x;
					float b = ( vUv.y > 0.0 ) ? vUv.y - 1.0 : vUv.y + 1.0;
					float len2 = a * a + b * b;
					float dlen = fwidth( len2 );

					if ( abs( vUv.y ) > 1.0 ) {

						alpha = 1.0 - smoothstep( 1.0 - dlen, 1.0 + dlen, len2 );

					}

				#else

					if ( abs( vUv.y ) > 1.0 ) {

						float a = vUv.x;
						float b = ( vUv.y > 0.0 ) ? vUv.y - 1.0 : vUv.y + 1.0;
						float len2 = a * a + b * b;

						if ( len2 > 1.0 ) discard;

					}

				#endif

			#endif

			#include <logdepthbuf_fragment>
			#include <color_fragment>

			gl_FragColor = vec4( diffuseColor.rgb, alpha );

			#include <tonemapping_fragment>
			#include <colorspace_fragment>
			#include <fog_fragment>
			#include <premultiplied_alpha_fragment>

		}
		`};var pt=class extends ke{constructor(e){super({type:`LineMaterial`,uniforms:Oe.clone(Ne.line.uniforms),vertexShader:Ne.line.vertexShader,fragmentShader:Ne.line.fragmentShader,clipping:!0}),this.isLineMaterial=!0,this.setValues(e)}get color(){return this.uniforms.diffuse.value}set color(e){this.uniforms.diffuse.value=e}get worldUnits(){return`WORLD_UNITS`in this.defines}set worldUnits(e){e===!0!==this.worldUnits&&(this.needsUpdate=!0),e===!0?this.defines.WORLD_UNITS=``:delete this.defines.WORLD_UNITS}get linewidth(){return this.uniforms.linewidth.value}set linewidth(e){this.uniforms.linewidth&&(this.uniforms.linewidth.value=e)}get dashed(){return`USE_DASH`in this.defines}set dashed(e){e===!0!==this.dashed&&(this.needsUpdate=!0),e===!0?this.defines.USE_DASH=``:delete this.defines.USE_DASH}get dashScale(){return this.uniforms.dashScale.value}set dashScale(e){this.uniforms.dashScale.value=e}get dashSize(){return this.uniforms.dashSize.value}set dashSize(e){this.uniforms.dashSize.value=e}get dashOffset(){return this.uniforms.dashOffset.value}set dashOffset(e){this.uniforms.dashOffset.value=e}get gapSize(){return this.uniforms.gapSize.value}set gapSize(e){this.uniforms.gapSize.value=e}get opacity(){return this.uniforms.opacity.value}set opacity(e){this.uniforms&&(this.uniforms.opacity.value=e)}get resolution(){return this.uniforms.resolution.value}set resolution(e){this.uniforms.resolution.value.copy(e)}get alphaToCoverage(){return`USE_ALPHA_TO_COVERAGE`in this.defines}set alphaToCoverage(e){this.defines&&(e===!0!==this.alphaToCoverage&&(this.needsUpdate=!0),e===!0?this.defines.USE_ALPHA_TO_COVERAGE=``:delete this.defines.USE_ALPHA_TO_COVERAGE)}},mt=new R,ht=new B,gt=new B,K=new R,q=new R,J=new R,_t=new B,vt=new xe,Y=new Ce,yt=new B,bt=new ce,xt=new be,X=new R,Z,Q;function St(e,t,n){return X.set(0,0,-t,1).applyMatrix4(e.projectionMatrix),X.multiplyScalar(1/X.w),X.x=Q/n.width,X.y=Q/n.height,X.applyMatrix4(e.projectionMatrixInverse),X.multiplyScalar(1/X.w),Math.abs(Math.max(X.x,X.y))}function Ct(e,t){let n=e.matrixWorld,r=e.geometry,i=r.attributes.instanceStart,a=r.attributes.instanceEnd,o=Math.min(r.instanceCount,i.count);for(let r=0,s=o;r<s;r++){Y.start.fromBufferAttribute(i,r),Y.end.fromBufferAttribute(a,r),Y.applyMatrix4(n);let o=new B,s=new B;Z.distanceSqToSegment(Y.start,Y.end,s,o),s.distanceTo(o)<Q*.5&&t.push({point:s,pointOnLine:o,distance:Z.origin.distanceTo(s),object:e,face:null,faceIndex:r,uv:null,uv1:null})}}function wt(e,t,n){let r=t.projectionMatrix,i=e.material.resolution,a=e.matrixWorld,o=e.geometry,s=o.attributes.instanceStart,c=o.attributes.instanceEnd,l=Math.min(o.instanceCount,s.count),u=-t.near;Z.at(1,J),J.w=1,J.applyMatrix4(t.matrixWorldInverse),J.applyMatrix4(r),J.multiplyScalar(1/J.w),J.x*=i.x/2,J.y*=i.y/2,J.z=0,_t.copy(J),vt.multiplyMatrices(t.matrixWorldInverse,a);for(let t=0,o=l;t<o;t++){if(K.fromBufferAttribute(s,t),q.fromBufferAttribute(c,t),K.w=1,q.w=1,K.applyMatrix4(vt),q.applyMatrix4(vt),K.z>u&&q.z>u)continue;if(K.z>u){let e=K.z-q.z,t=(K.z-u)/e;K.lerp(q,t)}else if(q.z>u){let e=q.z-K.z,t=(q.z-u)/e;q.lerp(K,t)}K.applyMatrix4(r),q.applyMatrix4(r),K.multiplyScalar(1/K.w),q.multiplyScalar(1/q.w),K.x*=i.x/2,K.y*=i.y/2,q.x*=i.x/2,q.y*=i.y/2,Y.start.copy(K),Y.start.z=0,Y.end.copy(q),Y.end.z=0;let o=Y.closestPointToPointParameter(_t,!0);Y.at(o,yt);let l=Ae.lerp(K.z,q.z,o),d=l>=-1&&l<=1,f=_t.distanceTo(yt)<Q*.5;if(d&&f){Y.start.fromBufferAttribute(s,t),Y.end.fromBufferAttribute(c,t),Y.start.applyMatrix4(a),Y.end.applyMatrix4(a);let r=new B,i=new B;Z.distanceSqToSegment(Y.start,Y.end,i,r),n.push({point:i,pointOnLine:r,distance:Z.origin.distanceTo(i),object:e,face:null,faceIndex:t,uv:null,uv1:null})}}}var Tt=class extends ye{constructor(e=new Le,t=new pt({color:Math.random()*16777215})){super(e,t),this.isLineSegments2=!0,this.type=`LineSegments2`}computeLineDistances(){let e=this.geometry,t=e.attributes.instanceStart,n=e.attributes.instanceEnd,r=new Float32Array(2*t.count);for(let e=0,i=0,a=t.count;e<a;e++,i+=2)ht.fromBufferAttribute(t,e),gt.fromBufferAttribute(n,e),r[i]=i===0?0:r[i-1],r[i+1]=r[i]+ht.distanceTo(gt);let i=new Ee(r,2,1);return e.setAttribute(`instanceDistanceStart`,new De(i,1,0)),e.setAttribute(`instanceDistanceEnd`,new De(i,1,1)),this}raycast(e,t){let n=this.material.worldUnits,r=e.camera;if(r===null&&!n&&console.error(`LineSegments2: "Raycaster.camera" needs to be set in order to raycast against LineSegments2 while worldUnits is set to false.`),n===!1&&(this.material.resolution.x===0||this.material.resolution.y===0))return;let i=e.params.Line2===void 0?0:e.params.Line2.threshold||0;Z=e.ray;let a=this.matrixWorld,o=this.geometry,s=this.material;Q=s.linewidth+i,o.boundingSphere===null&&o.computeBoundingSphere(),xt.copy(o.boundingSphere).applyMatrix4(a);let c;if(c=n?Q*.5:St(r,Math.max(r.near,xt.distanceToPoint(Z.origin)),s.resolution),xt.radius+=c,Z.intersectsSphere(xt)===!1)return;o.boundingBox===null&&o.computeBoundingBox(),bt.copy(o.boundingBox).applyMatrix4(a);let l;l=n?Q*.5:St(r,Math.max(r.near,bt.distanceToPoint(Z.origin)),s.resolution),bt.expandByScalar(l),Z.intersectsBox(bt)!==!1&&(n?Ct(this,t):wt(this,r,t))}onBeforeRender(e){let t=this.material.uniforms;t&&t.resolution&&(e.getViewport(mt),this.material.uniforms.resolution.value.set(mt.z,mt.w))}},Et=class extends Tt{constructor(e=new Ie,t=new pt({color:Math.random()*16777215})){super(e,t),this.isLine2=!0,this.type=`Line2`}},Dt=9,Ot=3,kt=3,At=13,jt=23,Mt=new Set([`$$slots`,`$$events`,`$$legacy`,`length`,`width`,`axesColors`,`depthTest`]),Nt=f(`<!> <!>`,1);function Pt(e,t){x(t,!0);let n=A(t,`length`,3,1),r=A(t,`width`,3,1),i=A(t,`axesColors`,19,()=>[`red`,`green`,`blue`]),a=A(t,`depthTest`,3,!0),o=N(t,Mt),s=new Et,c=new Ie,l=new ve,d=P(new pt),f=P(new Float32Array(27)),p=P(new Float32Array(27));b(()=>{d.linewidth=r()}),b(()=>{for(let[e,t]of i().entries()){l.set(t);let n=e*Dt,r=n+Dt;for(let e=n;e<r;e+=Ot)f[e+0]=l.r,f[e+1]=l.g,f[e+2]=l.b}c.setColors(f)}),b(()=>{p[kt]=n(),p[At]=n(),p[jt]=n(),c.setPositions(p)}),V(e,D({get is(){return s}},()=>o,{raycast:()=>null,children:(e,t)=>{var n=Nt(),r=j(n);V(r,{get is(){return c}});var i=O(r,2);V(i,{get is(){return d},vertexColors:!0,get depthTest(){return a()}}),m(e,n)},$$slots:{default:!0}})),u()}var $={grid:0,axes:1,points:2,motionPath:3,markers:4},Ft=f(`<!> <!> <!>`,1);function It(e,t){x(t,!0);let n=[U(W.xAxis)??``,U(W.yAxis)??``,U(W.zAxis)??``];var r=Ft(),i=j(r);{let e=d(()=>U(W.gridCell)),t=d(()=>U(W.gridSection));Re(i,{infiniteGrid:!0,fadeDistance:150,get renderOrder(){return $.grid},"rotation.x":Math.PI/2,get cellColor(){return k(e)},get sectionColor(){return k(t)},sectionThickness:1.5,"position.z":-.1})}var a=O(i,2);Pt(a,{length:1e4,get axesColors(){return n}}),Pt(O(a,2),{"rotation.z":Math.PI,length:1e4,get axesColors(){return n}}),m(e,r),u()}function Lt(e,t,n,r){if(e.clientWidth===0||e.clientHeight===0)throw Error(`normalizeDeviceCoordinates cannot operate on a dimensionless element`);let i=e.getBoundingClientRect();r.x=(t-i.x)/e.clientWidth*2-1,r.y=-((n-i.y)/e.clientHeight*2)+1}var Rt=4;function zt(e){let{renderer:t,camera:n,dom:r}=Pe(),i=t.domElement,a=new pe,o=new z,s=new z,c=new z,l=new oe;l.normal.set(0,0,-1);let u=0;function d(e){s.set(e.clientX,e.clientY),u=Math.max(u,o.distanceTo(s))}function f(e){o.set(e.clientX,e.clientY),u=0}function p(t){if(d(t),u>Rt)return;let r=new B;Lt(i,t.clientX,t.clientY,c),a.setFromCamera(c,n.current),a.ray.intersectPlane(l,r),e(r)}g(()=>(r.addEventListener(`pointerdown`,f),r.addEventListener(`pointermove`,d),r.addEventListener(`click`,p),()=>{r.removeEventListener(`pointerdown`,f),r.removeEventListener(`pointermove`,d),r.removeEventListener(`click`,p)}))}var Bt=new he,Vt=new Set([`$$slots`,`$$events`,`$$legacy`,`name`,`url`,`rotation`]);function Ht(e,t){x(t,!0);let n=A(t,`rotation`,3,0),r=N(t,Vt);var i=M(),a=j(i);l(a,()=>V.Sprite,(e,i)=>{i(e,D({get name(){return t.name}},()=>r,{get renderOrder(){return $.markers},children:(e,r)=>{var i=M(),a=j(i);{let e=d(()=>Bt.load(t.url)),r=d(()=>U(`--color-power-wire-bright`));l(a,()=>V.SpriteMaterial,(t,i)=>{i(t,{get map(){return k(e)},sizeAttenuation:!1,get color(){return k(r)},get rotation(){return n()}})})}m(e,i)},$$slots:{default:!0}}))}),m(e,i),u()}var Ut=6,Wt=f(`<!> <!>`,1);function Gt(e,t){x(t,!0);let n=U(`--color-power-wire-bright`)??``;function r(e){if(e===void 0)return;let t=[];for(let n=0;n<e.length-1;n+=2){let r=e[n],i=e[n+1];r!==void 0&&i!==void 0&&t.push(r,i,0)}if(t.length<Ut)return;let n=new Ie;return n.setPositions(t),n}let i=d(()=>r(t.path));ee(()=>{let e=k(i);return()=>e?.dispose()});var a=M(),o=j(a),s=e=>{V(e,{get is(){return Et},get renderOrder(){return $.motionPath},children:(e,t)=>{var r=Wt(),a=j(r);V(a,{get is(){return pt},get color(){return n},linewidth:1});var o=O(a,2);V(o,{get is(){return k(i)}}),m(e,r)},$$slots:{default:!0}})};v(o,e=>{k(i)&&e(s)}),m(e,a),u()}var Kt=class extends fe{constructor(e){super(e),this.littleEndian=!0}load(e,t,n,r){let i=this,a=new ue(i.manager);a.setPriority(i.priority),a.setCache(i.cache),a.setPath(i.path),a.setResponseType(`arraybuffer`),a.setRequestHeader(i.requestHeader),a.setWithCredentials(i.withCredentials),a.load(e,function(n){try{t(i.parse(n))}catch(t){r?r(t):console.error(t),i.manager.itemError(e)}},n,r)}_getDataView(e,t,n,r){switch(n){case`F`:return r===8?e.getFloat64(t,this.littleEndian):e.getFloat32(t,this.littleEndian);case`I`:return r===1?e.getInt8(t):r===2?e.getInt16(t,this.littleEndian):e.getInt32(t,this.littleEndian);case`U`:return r===1?e.getUint8(t):r===2?e.getUint16(t,this.littleEndian):e.getUint32(t,this.littleEndian)}}parse(e){function t(e,t){let n=e.length,r=new Uint8Array(t),i=0,a=0,o,s,c;do if(o=e[i++],o<32){if(o++,a+o>t)throw Error(`THREE.PCDLoader: Output buffer is not large enough`);if(i+o>n)throw Error(`THREE.PCDLoader: Invalid compressed data`);do r[a++]=e[i++];while(--o)}else{if(s=o>>5,c=a-((o&31)<<8)-1,i>=n||s===7&&(s+=e[i++],i>=n))throw Error(`THREE.PCDLoader: Invalid compressed data`);if(c-=e[i++],a+s+2>t)throw Error(`THREE.PCDLoader: Output buffer is not large enough`);if(c<0||c>=a)throw Error(`THREE.PCDLoader: Invalid compressed data`);do r[a++]=r[c++];while(--s+2)}while(i<n);return r}function n(e){let t={},n=new Uint8Array(e),r=``,i=``,a=0,o=!1,s=n.length;for(;a<s&&o===!1;){let e=String.fromCharCode(n[a++]);e===`
`||e===`\r`?(i.trim().toLowerCase().startsWith(`data`)&&(o=!0),i=``):i+=e,r+=e}let c=r.search(/[\r\n]DATA\s(\S*)\s/i),l=/[\r\n]DATA\s(\S*)\s/i.exec(r.slice(c-1));if(t.data=l[1],t.headerLen=l[0].length+c,t.str=r.slice(0,t.headerLen),t.str=t.str.replace(/^#.*/gm,``),t.version=/^VERSION (.*)/im.exec(t.str),t.fields=/^FIELDS (.*)/im.exec(t.str),t.size=/^SIZE (.*)/im.exec(t.str),t.type=/^TYPE (.*)/im.exec(t.str),t.count=/^COUNT (.*)/im.exec(t.str),t.width=/^WIDTH (.*)/im.exec(t.str),t.height=/^HEIGHT (.*)/im.exec(t.str),t.viewpoint=/^VIEWPOINT (.*)/im.exec(t.str),t.points=/^POINTS (.*)/im.exec(t.str),t.version!==null&&(t.version=parseFloat(t.version[1])),t.fields=t.fields===null?[]:t.fields[1].split(` `),t.type!==null&&(t.type=t.type[1].split(` `)),t.width!==null&&(t.width=parseInt(t.width[1])),t.height!==null&&(t.height=parseInt(t.height[1])),t.viewpoint!==null&&(t.viewpoint=t.viewpoint[1]),t.points!==null&&(t.points=parseInt(t.points[1],10)),t.points===null&&(t.points=t.width*t.height),t.size!==null&&(t.size=t.size[1].split(` `).map(function(e){return parseInt(e,10)})),t.count!==null)t.count=t.count[1].split(` `).map(function(e){return parseInt(e,10)});else{t.count=[];for(let e=0,n=t.fields.length;e<n;e++)t.count.push(1)}t.offset={};let u=0,d=0;for(let e=0,n=t.fields.length;e<n;e++)t.data===`ascii`?(t.offset[t.fields[e]]=d,d+=t.count[e]):(t.offset[t.fields[e]]=u,u+=t.size[e]*t.count[e]);return t.rowSize=u,t}let r=n(e),i=[],a=[],o=[],s=[],c=[],l=new ve;if(r.data===`ascii`){let t=r.offset,n=new TextDecoder().decode(e).slice(r.headerLen).split(`
`);for(let e=0,u=n.length;e<u;e++){if(n[e]===``)continue;let u=n[e].trim().split(/\s+/);if(t.x!==void 0&&(i.push(parseFloat(u[t.x])),i.push(parseFloat(u[t.y])),i.push(parseFloat(u[t.z]))),t.rgb!==void 0){let e=r.fields.findIndex(e=>e===`rgb`),n=r.type[e],i=parseFloat(u[t.rgb]),a=i;if(n===`F`){let e=new Float32Array(1);e[0]=i,a=new Int32Array(e.buffer)[0]}let s=(a>>16&255)/255,c=(a>>8&255)/255,d=((a|0)&255)/255;l.setRGB(s,c,d,ge),o.push(l.r,l.g,l.b)}t.normal_x!==void 0&&(a.push(parseFloat(u[t.normal_x])),a.push(parseFloat(u[t.normal_y])),a.push(parseFloat(u[t.normal_z]))),t.intensity!==void 0&&s.push(parseFloat(u[t.intensity])),t.label!==void 0&&c.push(parseInt(u[t.label]))}}if(r.data===`binary_compressed`){let n=new Uint32Array(e.slice(r.headerLen,r.headerLen+8)),u=n[0],d=n[1],f=t(new Uint8Array(e,r.headerLen+8,u),d),p=new DataView(f.buffer),m=r.offset;for(let e=0;e<r.points;e++){if(m.x!==void 0){let t=r.fields.indexOf(`x`),n=r.fields.indexOf(`y`),a=r.fields.indexOf(`z`);i.push(this._getDataView(p,r.points*m.x+r.size[t]*e,r.type[t],r.size[t])),i.push(this._getDataView(p,r.points*m.y+r.size[n]*e,r.type[n],r.size[n])),i.push(this._getDataView(p,r.points*m.z+r.size[a]*e,r.type[a],r.size[a]))}if(m.rgb!==void 0){let t=r.fields.indexOf(`rgb`),n=p.getUint8(r.points*m.rgb+r.size[t]*e+2)/255,i=p.getUint8(r.points*m.rgb+r.size[t]*e+1)/255,a=p.getUint8(r.points*m.rgb+r.size[t]*e+0)/255;l.setRGB(n,i,a,ge),o.push(l.r,l.g,l.b)}if(m.normal_x!==void 0){let t=r.fields.indexOf(`normal_x`),n=r.fields.indexOf(`normal_y`),i=r.fields.indexOf(`normal_z`);a.push(this._getDataView(p,r.points*m.normal_x+r.size[t]*e,r.type[t],r.size[t])),a.push(this._getDataView(p,r.points*m.normal_y+r.size[n]*e,r.type[n],r.size[n])),a.push(this._getDataView(p,r.points*m.normal_z+r.size[i]*e,r.type[i],r.size[i]))}if(m.intensity!==void 0){let t=r.fields.indexOf(`intensity`);s.push(this._getDataView(p,r.points*m.intensity+r.size[t]*e,r.type[t],r.size[t]))}if(m.label!==void 0){let t=r.fields.indexOf(`label`);c.push(this._getDataView(p,r.points*m.label+r.size[t]*e,r.type[t],r.size[t]))}}}if(r.data===`binary`){let t=new DataView(e,r.headerLen),n=r.offset;for(let e=0,u=0;e<r.points;e++,u+=r.rowSize){if(n.x!==void 0){let e=r.fields.indexOf(`x`),a=r.fields.indexOf(`y`),o=r.fields.indexOf(`z`);i.push(this._getDataView(t,u+n.x,r.type[e],r.size[e])),i.push(this._getDataView(t,u+n.y,r.type[a],r.size[a])),i.push(this._getDataView(t,u+n.z,r.type[o],r.size[o]))}if(n.rgb!==void 0){let e=t.getUint8(u+n.rgb+2)/255,r=t.getUint8(u+n.rgb+1)/255,i=t.getUint8(u+n.rgb+0)/255;l.setRGB(e,r,i,ge),o.push(l.r,l.g,l.b)}if(n.normal_x!==void 0){let e=r.fields.indexOf(`normal_x`),i=r.fields.indexOf(`normal_y`),o=r.fields.indexOf(`normal_z`);a.push(this._getDataView(t,u+n.normal_x,r.type[e],r.size[e])),a.push(this._getDataView(t,u+n.normal_y,r.type[i],r.size[i])),a.push(this._getDataView(t,u+n.normal_z,r.type[o],r.size[o]))}if(n.intensity!==void 0){let e=r.fields.indexOf(`intensity`);s.push(this._getDataView(t,u+n.intensity,r.type[e],r.size[e]))}if(n.label!==void 0){let e=r.fields.indexOf(`label`);c.push(this._getDataView(t,u+n.label,r.type[e],r.size[e]))}}}let u=new Se;i.length>0&&u.setAttribute(`position`,new me(i,3)),a.length>0&&u.setAttribute(`normal`,new me(a,3)),o.length>0&&u.setAttribute(`color`,new me(o,3)),s.length>0&&u.setAttribute(`intensity`,new me(s,1)),c.length>0&&u.setAttribute(`label`,new Te(c,1)),u.computeBoundingSphere();let d=new de({size:.005});return o.length>0&&(d.vertexColors=!0),new le(u,d)}},qt=[[240,240,240],[220,220,220],[200,200,200],[190,190,190],[170,170,170],[150,150,150],[40,40,40],[20,20,20],[10,10,10],[0,0,0]].map(([e,t,n])=>new B(e,t,n).multiplyScalar(1/255));function Jt(e){let t=new ve(U(`--color-cyberpunk-bright`));for(let n=0;n<e.count;n+=1){if(e.getX(n)===1){e.setXYZ(n,t.r,t.g,t.b);continue}let r=Xt(e.getZ(n)*10);e.setXYZ(n,r.x,r.y,r.z)}}function Yt(e,t){let n=Math.max(Math.min(100,e*255),0);return Math.floor((t-1)*n/100)}function Xt(e){return qt[Yt(e,qt.length)]??new B}function Zt(e,t){x(t,!0);let n=new Kt,r=d(()=>n.parse(t.pointcloud.buffer));var i=M(),a=j(i),o=e=>{V(e,{get is(){return k(r)},get renderOrder(){return $.points},frustumCulled:!1,oncreate:e=>{let{color:n}=e.geometry.attributes;n instanceof ae&&Jt(n),e.geometry.computeBoundingSphere();let{boundingSphere:r}=e.geometry;if(r!==null){let e=r.radius,n=r.center;t.onupdate({center:n,radius:e})}},children:(e,n)=>{V(e,{get is(){return k(r).material},get size(){return t.size},sizeAttenuation:!1})},$$slots:{default:!0}})};v(a,e=>{k(r)&&e(o)}),m(e,i),u()}var Qt=15.5,$t=.03,en=10,tn=f(`<!> <!> <!> <!> <!> <!>`,1);function nn(e,t){x(t,!0);let n=A(t,`basePose`,3,void 0),r=A(t,`motionPath`,3,void 0),i=Object.assign(new se,{zoom:en}),{renderer:a,invalidate:s,dom:c}=Pe();zt(e=>t.onclick(e));let l=new ut(i,c),f=_(!1),p=_(P(i.zoom));function h(){s(),o(p,i.zoom,!0)}function g({center:e,radius:t}){if(!k(f)){i.position.set(e.x,e.y,1),i.lookAt(e.x,e.y,0),l.target.set(e.x,e.y,0);let n=a.domElement.clientHeight/a.domElement.clientWidth,r=.008;i.zoom=n>1?1/(t*r):2/(t*r),i.updateProjectionMatrix(),o(p,i.zoom,!0)}}let y=d(()=>Qt/k(p));var b=tn(),S=j(b);V(S,{get is(){return i},makeDefault:!0,near:.1,far:2,zoom:en,children:(e,t)=>{V(e,{get is(){return l},enableRotate:!1,screenSpacePanning:!0,onchange:h,onstart:()=>o(f,!0)})},$$slots:{default:!0}});var C=O(S,2),w=e=>{It(e,{})};v(C,e=>{t.helpers&&e(w)});var T=O(C,2),E=e=>{{let n=d(()=>k(p)*$t*window.devicePixelRatio);Zt(e,{get pointcloud(){return t.pointcloud},get size(){return k(n)},onupdate:g})}};v(T,e=>{t.pointcloud&&e(E)});var D=O(T,2);{let e=d(()=>n()!==void 0),t=d(()=>n()?.x),r=d(()=>n()?.y),i=d(()=>Ae.degToRad((n()?.theta??0)-90));Ht(D,{name:`Base marker`,get url(){return dt},get visible(){return k(e)},get"position.x"(){return k(t)},get"position.y"(){return k(r)},get"scale.x"(){return k(y)},get"scale.y"(){return k(y)},get rotation(){return k(i)}})}var M=O(D,2);{let e=d(()=>t.destination!==void 0),n=d(()=>t.destination?.x),r=d(()=>t.destination?.y);Ht(M,{name:`Destination marker`,get visible(){return k(e)},get url(){return ft},get"position.x"(){return k(n)},get"position.y"(){return k(r)},get"scale.x"(){return k(y)},get"scale.y"(){return k(y)},"center.x":.5,"center.y":.05})}Gt(O(M,2),{get path(){return r()}}),m(e,b),u()}var rn=f(`<p class="text-subtle-1 text-xs">Grid set to 1 meter</p>`),an=f(`<div class="flex flex-col gap-1"><!> <!></div>`),on=f(`<div class="relative h-full w-full"><!> <div class="absolute inset-x-0 bottom-0 z-10 flex max-h-full flex-col"><!></div></div>`);function sn(e,t){let n=A(t,`helpers`,3,!0),r=A(t,`legendOpen`,3,!0),i=_(void 0);var a=on(),s=T(a);je(s,{children:(e,r)=>{nn(e,{get helpers(){return n()},get pointcloud(){return t.pointcloud},get basePose(){return t.basePose},get destination(){return t.destination},get motionPath(){return t.motionPath},get onclick(){return t.onclick}})},$$slots:{default:!0}});var c=O(s,2),l=T(c);Be(l,{"aria-label":`Map legend`,class:`min-h-0 overflow-auto`,children:(e,t)=>{var a=()=>k(i)??r(),s=e=>o(i,e,!0);ze(e,{get open(){return a()},set open(e){s(e)},title:`Legend`,children:(e,t)=>{var r=an(),i=T(r);ot(i,{});var a=O(i,2),o=e=>{var t=rn();m(e,t)};v(a,e=>{n()&&e(o)}),C(r),m(e,r)},$$slots:{default:!0}})},$$slots:{default:!0}}),C(c),C(a),m(e,a)}var cn={xs:320,"2xl":672,"4xl":896},ln=f(`This resource is using Cloud SLAM. <a class="text-link" href="https://docs.viam.com/operate/reference/services/slam/cloudslam/" target="_blank" rel="noopener noreferrer external">Learn more (opens in a new tab)</a>`,1),un=f(`<div class="p-2"><!></div>`);function dn(e){var t=un(),n=T(t);We(n,{children:(e,t)=>{var n=M(),r=j(n);l(r,()=>We.Description,(e,t)=>{t(e,{children:(e,t)=>{p();var n=ln();p(),m(e,n)},$$slots:{default:!0}})}),m(e,n)},$$slots:{default:!0}}),C(t),m(e,t)}var fn=`builtin`,pn=ne(`SLAM`,()=>({moveOnMap:Je(),moveTarget:mn()}));function mn(){return P({baseName:``,motionName:``,destinationX:void 0,destinationY:void 0})}var hn=!0,gn=`rdk:component:base/`,_n=5,vn=cn[`2xl`],yn=f(`<div class="bg-light grid size-full place-content-center p-2"><button class="button button-dark button-compact" type="button">Retry</button></div>`),bn=f(`<div class="bg-light grid size-full place-content-center"><!></div>`),xn=f(`<div aria-label="2D map" class="relative aspect-square w-full" role="group"><!></div>`),Sn=f(`<div class="flex w-full min-w-0 flex-col"><!> <div class="w-58 max-w-full pt-2"><!></div></div>`);function Cn(n,c){x(c,!0);let f=e=>{var t=xn(),n=T(t),r=e=>{{let t=d(()=>({x:y.data.pose.x/H,y:y.data.pose.y/H,theta:y.data.pose.theta}));sn(e,{get pointcloud(){return b.data},get basePose(){return k(t)},get motionPath(){return k(ee)},get destination(){return k(te)},helpers:!0,get legendOpen(){return k(P)},onclick:I})}},i=e=>{var t=yn(),n=E(t);a(`click`,n,()=>void g.refetch()),m(e,t)},o=e=>{var t=bn(),n=T(t);He(n,{label:`Loading map`,class:`w-48`}),C(t),m(e,t)};v(n,e=>{y.data?.pose!==void 0&&b.data!==void 0&&k(P)!==void 0?e(r):g.isError?e(i,1):e(o,-1)}),C(t),s(t,()=>D),m(e,t)},p=Qe(()=>c.partID,()=>c.resourceName,`slam`,Ze.FIVE_SEC),h=re(t,()=>c.partID,()=>c.resourceName),g=L(h,`getProperties`,{refetchInterval:!1}),y=L(h,`getPosition`,()=>({enabled:g.data?.cloudSlam===!1,refetchInterval:p.current})),b=L(h,`getPointCloudMap`,()=>({enabled:g.data?.cloudSlam===!1,refetchInterval:g.data?.mappingMode!==r.MappingMode.LOCALIZE_ONLY&&p.current})),{moveTarget:S}=F(()=>pn(c.partID,c.resourceName)),w=Ge(()=>({queries:[g,y,b]}));function D(e){o(P,e.clientWidth<vn)}let A=re(i,()=>c.partID,()=>S.motionName||`builtin`),N=L(A,`getPlan`,()=>[S.baseName,hn],()=>({enabled:S.baseName!==``,refetchInterval:p.current})),P=_(void 0),ee=d(()=>N.data?.currentPlanWithStatus?.status?.state===e.PlanState.IN_PROGRESS?new Float32Array((N.data.currentPlanWithStatus.plan?.steps??[]).map(e=>e.step[`${gn}${S.baseName}`]?.pose).flatMap(e=>e?[e.x/H,e.y/H]:[])):void 0);function I(e){S.destinationX=Number.parseFloat(e.x.toFixed(_n)),S.destinationY=Number.parseFloat(e.y.toFixed(_n))}let te=d(()=>S.destinationX!==void 0&&S.destinationY!==void 0?new z(S.destinationX,S.destinationY):void 0);Xe(n,{title:`Map`,class:`@container w-full min-w-0 flex-col`,get sectionErrors(){return w},headingClass:`pb-2`,children:(e,t)=>{var n=M(),r=j(n);l(r,()=>Ke.Body,(e,t)=>{t(e,{children:(e,t)=>{Ye(e,{get partID(){return c.partID},connected:e=>{var t=Sn(),n=T(t),r=e=>{dn(e,{})},i=e=>{f(e)};v(n,e=>{g.data?.cloudSlam?e(r):e(i,-1)});var a=O(n,2),o=T(a);{let e=d(()=>[y,b]);$e(o,{get refetchInterval(){return p},get queries(){return k(e)}})}C(a),C(t),m(e,t)},$$slots:{connected:!0}})},$$slots:{default:!0}})}),m(e,n)},$$slots:{default:!0}}),u()}y([`click`]);var wn=`Wait for the move in flight to finish.`,Tn=`Waiting for position`,En=`Enter an end position X and Y first.`,Dn=f(`<span class="progress-dots" aria-hidden="true"></span>`),On=f(`<button><!> Execute</button>`),kn=f(`<div class="flex flex-col gap-2"><!> <div class="field-grid gap-y-1" role="group"><p class="text-subtle-1 text-xs font-semibold">End position</p> <!> <!></div> <div class="flex items-center gap-2"><div class="min-w-0 flex-1"><!></div> <!> <button class="button button-danger button-outline button-compact uppercase" type="button"><!> Stop</button></div></div>`);function An(e,t){let n=S();x(t,!0);let r=A(t,`x`,15),i=A(t,`y`,15),s=_(void 0);function l(e){return e!==void 0&&Number.isFinite(e)?e:void 0}let f=d(()=>{let e=l(r()),t=l(i());if(e!==void 0&&t!==void 0)return{x:e,y:t}}),g=d(()=>t.isMoving?wn:t.isWaitingForPosition?Tn:k(f)===void 0?En:void 0);function y(){k(f)&&!t.isMoving&&!t.isWaitingForPosition&&t.moveOnMap(k(f),l(k(s)))}var b=kn(),E=T(b);et(E,{label:`Plan deviation`,suffix:`m`,placeholder:`1`,step:.01,clearable:!0,get value(){return k(s)},set value(e){o(s,e,!0)}});var D=O(E,2),j=T(D),M=O(j,2);et(M,{label:`X`,suffix:`m`,step:.01,clearable:!0,get value(){return r()},set value(e){r(e)}});var N=O(M,2);et(N,{label:`Y`,suffix:`m`,step:.01,clearable:!0,get value(){return i()},set value(e){i(e)}}),C(D);var P=O(D,2),F=T(P),ee=T(F);nt(ee,{get text(){return t.statusText},get isFailure(){return t.isFailure}}),C(F);var I=O(F,2);tt(I,{get reason(){return k(g)},children:(e,n=h)=>{var r=On();w(r,()=>({class:`button button-dark button-compact`,type:`button`,...n(),onclick:y}));var i=T(r),a=e=>{var t=Dn();m(e,t)},o=e=>{Ue(e,{get icon(){return qe}})};v(i,e=>{t.isMoving?e(a):e(o,-1)}),p(),C(r),m(e,r)},$$slots:{default:!0}});var ne=O(I,2),L=T(ne);Ue(L,{get icon(){return Ve}}),p(),C(ne),C(P),C(b),c(()=>{te(D,`aria-labelledby`,n),te(j,`id`,n)}),a(`click`,ne,function(...e){t.stopPlan?.apply(this,e)}),m(e,b),u()}y([`click`]);var jn=f(`<div class="field-grid w-full gap-y-2"><!> <!> <!></div>`);function Mn(e,r){x(r,!0);let a=re(t,()=>r.partID,()=>r.resourceName),s=L(a,`getProperties`,{refetchInterval:!1}),c=L(a,`getPosition`,()=>({enabled:s.data?.cloudSlam===!1,refetchInterval:!1})),{moveOnMap:f,moveTarget:p}=F(()=>pn(r.partID,r.resourceName)),h=re(i,()=>r.partID,()=>p.motionName||`builtin`),g=it(h,`moveOnMap`),v=it(h,`stopPlan`),y=Ge(()=>({queries:[s,c],mutations:[g,v]})),b=_(void 0),S=d(()=>{let{data:e,isError:t}=s;return e===void 0?!t:!e.cloudSlam&&c.data===void 0&&!c.isError}),w=d(()=>({name:p.baseName,namespace:`rdk`,type:`component`,subtype:`base`,localName:``,remotePath:[]})),E=d(()=>k(b)===void 0?f.isBusy?`Moving on map.`:``:`${k(b)} failed`);async function D(){if(s.data?.cloudSlam===!0)return{oX:0,oY:0,oZ:1,theta:0};let e=await c.refetch();if(e.isError)throw e.error;let t=e.data?.pose;return{oX:t?.oX??0,oY:t?.oY??0,oZ:t?.oZ??1,theta:t?.theta??0}}function A(e,t){let r=t===void 0?[]:[new n({planDeviationM:t})];f.isBusy||(o(b,void 0),f.run(async()=>{let t=await D();return g.mutateAsync([{x:e.x*H,y:e.y*H,z:0,...t},k(w).name,a.current?.name??``,...r])})?.then(e=>{e===`failed`&&o(b,`Move on map`)}))}function N(){o(b,void 0),v.mutate([k(w).name],{onError:()=>{o(b,`Stop`)}})}Xe(e,{title:`Move on map`,class:`flex-col gap-2`,get sectionErrors(){return y},children:(e,t)=>{var n=M(),r=j(n);l(r,()=>Ke.Body,(e,t)=>{t(e,{children:(e,t)=>{var n=jn(),r=T(n);rt(r,{label:`Base name`,get value(){return p.baseName},set value(e){p.baseName=e}});var i=O(r,2);rt(i,{label:`Motion name`,get placeholder(){return fn},get value(){return p.motionName},set value(e){p.motionName=e}});var a=O(i,2);{let e=d(()=>k(b)!==void 0);An(a,{moveOnMap:A,stopPlan:N,get isMoving(){return f.isBusy},get isWaitingForPosition(){return k(S)},get statusText(){return k(E)},get isFailure(){return k(e)},get x(){return p.destinationX},set x(e){p.destinationX=e},get y(){return p.destinationY},set y(e){p.destinationY=e}})}C(n),m(e,n)},$$slots:{default:!0}})}),m(e,n)},$$slots:{default:!0}}),u()}var Nn=f(`<div class="@container flex min-w-0 flex-col gap-2 p-2"><!> <!></div>`);function Pn(e,t){ie(e,{children:(e,n)=>{var r=Nn(),i=T(r);l(i,()=>Cn,(e,n)=>{n(e,{get partID(){return t.partID},get resourceName(){return t.resourceName}})});var a=O(i,2);l(a,()=>Mn,(e,n)=>{n(e,{get partID(){return t.partID},get resourceName(){return t.resourceName}})}),C(r),m(e,r)},$$slots:{default:!0}})}export{Pn as default};
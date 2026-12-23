// gem.c: a cut stone as a convex solid; every ray is refracted in, reflected inside with Fresnel losses and absorption, and let out, once per colour (dispersion)
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
typedef double D; typedef struct{D x,y,z;}V;
static V v(D x,D y,D z){V a={x,y,z};return a;} static D dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
static V add(V a,V b,D k){return v(a.x+b.x*k,a.y+b.y*k,a.z+b.z*k);} static V nrm(V a){D l=sqrt(dot(a,a));return v(a.x/l,a.y/l,a.z/l);}
static V N[400];static D Q[400];static int n=0;
static void plane(V a,D d){N[n]=a;Q[n++]=d;}
#define R(x) ((x)*M_PI/180)
// a facet leaning by a from the table towards azimuth az, through the point at distance r and height z (up: crown, else pavilion)
static void facet(D az,D a,D r,D z,int up){D s=sin(R(a)),c=cos(R(a))*(up?1:-1);V m=v(s*cos(R(az)),s*sin(R(az)),c);plane(m,s*r+c*z);}
static V M0,M1,M2;static V rot(V a){return v(dot(M0,a),dot(M1,a),dot(M2,a));}
static D sm(D a,D b,D x){D t=(x-a)/(b-a);t=t<0?0:t>1?1:t;return t*t*(3-2*t);}
static D box(V d,D az,D el,D w,D h,D soft){ // a soft box seen at azimuth/elevation from the camera axis
  V c=v(sin(R(az))*cos(R(el)),sin(R(el)),cos(R(az))*cos(R(el)));V u=nrm(v(c.z,0,-c.x));V t=v(c.y*u.z-c.z*u.y,c.z*u.x-c.x*u.z,c.x*u.y-c.y*u.x);D k=dot(d,c);if(k<=0)return 0;D a=fabs(dot(d,u)/k),b=fabs(dot(d,t)/k);D g=dot(d,u)/k/w*.5+.5,q=dot(d,t)/k/h*.5+.5;return (1-sm(w-soft,w+soft,a))*(1-sm(h-soft,h+soft,b))*(.35+.65*(.5*g+.5*q));}
static int MAT;static D AMB=1,PX=.22;
static D env(V d,int ch){ // the studio: dark room, a big light upper left, a strip on the right, a row of small lamps
  D e=.035+.16*sm(-.3,1,d.y)+.05*sm(.2,1,-d.x);
  e+=5.2*box(d,-38,42,.42,.30,.05)+3.0*box(d,48,22,.10,.62,.03)+1.7*box(d,8,68,.55,.13,.04)+1.1*box(d,-72,-8,.12,.7,.05);
  e+=.9*box(d,20,-48,.5,.12,.05);
  static const D L[9][3]={{-12,24,16},{22,38,14},{34,-12,12},{-30,-22,13},{-58,18,14},{4,-28,10},{62,48,13},{-20,62,14},{12,8,0}};
  for(int i=0;i<8;i++){V c=v(sin(R(L[i][0]))*cos(R(L[i][1])),sin(R(L[i][1])),cos(R(L[i][0]))*cos(R(L[i][1])));D k=dot(d,c);if(k>.985)e+=L[i][2]*sm(.9935,.9985,k);}
  if(d.z<0)e=e*.5+.10*AMB*(1+d.z*.6); // behind the stone
  return e*(ch==2?1.05:ch==0?.99:1);}
static D fres(D ci,D e,D*ct){D s=e*e*(1-ci*ci);if(s>=1){*ct=0;return 1;}D c=sqrt(1-s);*ct=c;D a=(e*ci-c)/(e*ci+c),b=(e*c-ci)/(e*c+ci);return .5*(a*a+b*b);}
int main(int c,char**A){ // gem <cut> <size> <ss> <tilt> <turn> <out> ior dr db  tr tg tb  sheen
  const char*cut=A[1];int S=atoi(A[2]),ss=atoi(A[3]);D tilt=atof(A[4]),turn=atof(A[5]);D ior=atof(A[7]),dr=atof(A[8]),db=atof(A[9]),T[3]={atof(A[10]),atof(A[11]),atof(A[12])};D sheen=c>13?atof(A[13]):0;AMB=c>14?atof(A[14]):1;D th=.05,ext=1.06;int i,j;
  if(!strcmp(cut,"round")){D hc=.44*tan(R(34.5));plane(v(0,0,1),hc);for(i=0;i<8;i++){facet(45*i,34.5,1,0,1);facet(45*i+22.5,21,.56*cos(R(22.5)),hc,1);facet(45*i+11.25,41,1,0,1);facet(45*i-11.25,41,1,0,1);facet(45*i,40.9,1,-th,0);facet(45*i+11.25,42.3,1,-th,0);facet(45*i-11.25,42.3,1,-th,0);}for(i=0;i<96;i++)plane(v(cos(R(3.75*i)),sin(R(3.75*i)),0),1);plane(v(0,0,-1),.85);ext=1.03;}
  else if(!strcmp(cut,"octagon")){D W=.76,H=1,C=(W+H-.36)/sqrt(2);D ap[8];for(i=0;i<8;i++)ap[i]=i%2?C*1.0:(i%4?H:W);
    D hc=.30;plane(v(0,0,1),hc);for(i=0;i<8;i++){D a=45*i,r=ap[i];plane(v(cos(R(a)),sin(R(a)),0),r);facet(a,50,r,0,1);facet(a,38,r-.115,.137,1);facet(a,26,r-.235,.231,1);
      facet(a,50,r,-th,0);facet(a,43,r-.13,-th-.155,0);facet(a,37,r-.34,-th-.35,0);}
    for(i=0;i<8;i++)facet(45*i+22.5,41.5,.90*(ap[i]+ap[(i+1)%8])*.5*1.04,-th,0);ext=1.03;}
  else if(!strcmp(cut,"hexagon")){D r=.885,hc=.33;plane(v(0,0,1),hc);for(i=0;i<6;i++){D a=60*i;plane(v(cos(R(a)),sin(R(a)),0),r);facet(a,46,r,0,1);facet(a+30,33,1.0,.01,1);facet(a,24,r-.24,.235,1);
      facet(a,44,r,-th,0);facet(a+30,40.5,.985,-th,0);facet(a+15,41.5,.93,-th,0);facet(a-15,41.5,.93,-th,0);}ext=1.04;}
  else { // marquise: two arcs that meet in points above and below
    D Rr=1.0876,off=Rr-.66,hc=.30;plane(v(0,0,1),hc);D st=66.8/4;for(int sd=0;sd<2;sd++){for(i=0;i<8;i++){D k0=(i-3.5)*st,a=k0+(sd?180:0),r=Rr-off*cos(R(k0));plane(v(cos(R(a)),sin(R(a)),0),r);facet(a,47,r,0,1);facet(a,43.5,r,-th,0);}
      for(i=-3;i<=3;i+=2){D k0=i*st,a=k0+(sd?180:0),r=Rr-off*cos(R(k0));facet(a,35,r+.004,.0,1);facet(a,39,r+.004,-th,0);}
      for(i=-2;i<=2;i+=2){D k0=i*st,a=k0+(sd?180:0),r=Rr-off*cos(R(k0));facet(a,22,r-.25,.205,1);}}
    for(i=0;i<2;i++){facet(90+180*i,24,.80,.10,1);facet(90+180*i,34,1.0,-th+.02,0);}ext=1.05;}
  // the camera looks along -z; the stone is turned about its axis, then tipped back
  D ca=cos(R(turn)),sa=sin(R(turn)),ct=cos(R(tilt)),st=sin(R(tilt));M0=v(ca,-sa,0);M1=v(sa*ct,ca*ct,st);M2=v(-sa*st,-ca*st,ct);
  for(i=0;i<n;i++)N[i]=rot(N[i]);
  float*im=calloc((size_t)S*S*4,sizeof(float));
  #pragma omp parallel for schedule(dynamic,4) private(j)
  for(int y=0;y<S;y++)for(int x=0;x<S;x++){D acc[4]={0};for(int s=0;s<ss*ss;s++){D px=((x+(s%ss+.5)/ss)/S*2-1)*ext,py=-((y+(s/ss+.5)/ss)/S*2-1)*ext;V o=v(px,py,5),d=v(0,0,-1);
      D t0=-1e9,t1=1e9;int hit=-1;for(j=0;j<n;j++){D a=dot(N[j],d),b=Q[j]-dot(N[j],o);if(fabs(a)<1e-12){if(b<0)t0=1e18;continue;}D t=b/a;if(a<0){if(t>t0){t0=t;hit=j;}}else if(t<t1)t1=t;}
      if(t0>=t1||hit<0)continue;acc[3]+=1;V P=add(o,d,t0),m=N[hit];D ci=-dot(d,m);V rf=add(d,m,2*ci);
      for(int ch=0;ch<3;ch++){D e=ior+(ch==0?-dr:ch==2?db:0),cc;D F=fres(ci,1/e,&cc);D L=F*env(nrm(add(rf,P,PX)),ch);
        if(sheen>0){D g=pow(fmax(0,dot(rf,nrm(v(.35,.55,.75)))),3)+.55*pow(fmax(0,dot(rf,nrm(v(-.6,-.5,.6)))),4);static const D sh[3]={.50,.27,1.0};g*=.35+.9*pow(.5+.5*sin(3.1*(P.x*.8-P.y*1.1)+1.2),2);L+=sheen*g*sh[ch];}
        V w=nrm(add(v(d.x/e,d.y/e,d.z/e),m,ci/e-cc)),p=P;D k=1-F;for(int bn=0;bn<14&&k>.002;bn++){D tm=1e9;int h=-1;for(j=0;j<n;j++){D a=dot(N[j],w);if(a<=1e-9)continue;D t=(Q[j]-dot(N[j],p))/a;if(t<tm){tm=t;h=j;}}if(h<0)break;if(tm<0)tm=0;
          p=add(p,w,tm);k*=pow(T[ch],tm);D cn=dot(w,N[h]),co,G=fres(cn,e,&co);if(G<1){V ou=nrm(add(v(w.x*e,w.y*e,w.z*e),N[h],co-e*cn));L+=k*(1-G)*env(nrm(add(ou,p,PX)),ch);}k*=G;w=nrm(add(w,N[h],-2*cn));}
        acc[ch]+=L;}}
    for(int q=0;q<4;q++)im[(y*S+x)*4+q]=acc[q]/(ss*ss);}
  FILE*f=fopen(A[6],"wb");fwrite(im,sizeof(float),(size_t)S*S*4,f);fclose(f);printf("%s planes %d\n",cut,n);return 0;}

use windows::{core::{Interface,PCWSTR},Win32::{Foundation::HMODULE,Graphics::{Direct3D::D3D_DRIVER_TYPE_UNKNOWN,Direct3D11::*,Dxgi::{*,Common::*},Gdi::*}}};
use dcv_color_primitives::{convert_image,ImageFormat,PixelFormat,ColorSpace};
use std::{io::{self,Write},time::{Instant,Duration}};
type Result<T> = std::result::Result<T,Box<dyn std::error::Error>>;
fn text(a:&[u16])->String{String::from_utf16_lossy(&a[..a.iter().position(|v|*v==0).unwrap_or(a.len())])}

// Only duplicate a single extended VDD. Never fall back to a numbered or physical output.
unsafe fn select()->Result<(IDXGIAdapter1,IDXGIOutput1)>{
 let factory:IDXGIFactory1=CreateDXGIFactory1()?;
 let mut found=None;
 for i in 0..16{
  let Ok(adapter)=factory.EnumAdapters1(i) else{break};
  for j in 0..32{
   let Ok(output)=adapter.EnumOutputs(j) else{break};
   let desc=output.GetDesc()?;
   if !desc.AttachedToDesktop.as_bool(){continue}
   let mut gpu=DISPLAY_DEVICEW::default();gpu.cb=std::mem::size_of_val(&gpu) as u32;
   for k in 0..32{
    if !EnumDisplayDevicesW(None,k,&mut gpu,0).as_bool(){break}
    if text(&gpu.DeviceName)!=text(&desc.DeviceName){continue}
    if text(&gpu.DeviceString)!="Virtual Display Driver" || gpu.StateFlags.contains(DISPLAY_DEVICE_PRIMARY_DEVICE) {break}
    let mut device=DISPLAY_DEVICEW::default();device.cb=gpu.cb;
    if !EnumDisplayDevicesW(PCWSTR(desc.DeviceName.as_ptr()),0,&mut device,0).as_bool(){break}
    if found.is_some(){return Err("ambiguous VDD".into())}
    found=Some((adapter.clone(),output.cast()?));break
   }
  }
 }
 found.ok_or("VDD unavailable".into())
}
fn convert(w:u32,h:u32,pitch:usize,src:&[u8],dst:&mut[u8])->Result<()>{
 let bgra=ImageFormat{pixel_format:PixelFormat::Bgra,color_space:ColorSpace::Rgb,num_planes:1};
 let nv12=ImageFormat{pixel_format:PixelFormat::Nv12,color_space:ColorSpace::Bt709,num_planes:2};
 let (y,uv)=dst.split_at_mut((w*h) as usize);
 convert_image(w,h,&bgra,Some(&[pitch]),&[src],&nv12,None,&mut[y,uv]).map_err(|_| "conversion failed")?;
 Ok(())
}
#[derive(Default)]
struct Pointer {
 position:DXGI_OUTDUPL_POINTER_POSITION,
 shape:DXGI_OUTDUPL_POINTER_SHAPE_INFO,
 bytes:Vec<u8>
}
impl Pointer {
 unsafe fn update(&mut self,dup:&IDXGIOutputDuplication,info:&DXGI_OUTDUPL_FRAME_INFO)->Result<()> {
  if info.LastMouseUpdateTime!=0 {self.position=info.PointerPosition}
  let size=info.PointerShapeBufferSize;
  if size>0 {
   if size>4194304 {return Err("invalid pointer".into())}
   self.bytes.resize(size as usize,0);
   let mut needed=0;
   dup.GetFramePointerShape(size,self.bytes.as_mut_ptr().cast(),&mut needed,&mut self.shape)?;
  }
  Ok(())
 }
 // Composite into the luma plane. Hardware-composited cursors are already in the texture.
 fn draw(&self,frame:&mut [u8],w:usize,h:usize){
  if !self.position.Visible.as_bool()||self.bytes.is_empty(){return}
  let s=&self.shape;
  let height=if s.Type==1{s.Height/2}else{s.Height};
  for row in 0..height.min(512){
   let y=self.position.Position.y+row as i32;
   if y<0||y>=h as i32{continue}
   for col in 0..s.Width.min(512){
    let x=self.position.Position.x+col as i32;
    if x<0||x>=w as i32{continue}
    let offset=row as usize*s.Pitch as usize;
    let dst=&mut frame[y as usize*w+x as usize];
    if s.Type==1 {
     let i=offset+(col/8) as usize;let bit=128u8>>(col%8);
     if let (Some(a),Some(b))=(self.bytes.get(i),self.bytes.get(i+height as usize*s.Pitch as usize)){
      if a&bit==0{*dst=16} if b&bit!=0{*dst=251u8.saturating_sub(*dst)}
     }
    }else if let Some(px)=self.bytes.get(offset+4*col as usize..offset+4*col as usize+4){
     let l=(16+(16*px[0] as u32+157*px[1] as u32+47*px[2] as u32)/256) as u8;
     let alpha=px[3] as u32;
     *dst=if s.Type==4{if alpha==0{l}else{*dst^l}}else{((l as u32*alpha+*dst as u32*(255-alpha))/255) as u8};
    }
   }
  }
 }
}
unsafe fn run(bench:bool)->Result<()>{
 let (adapter,output)=select()?;
 let adapter:IDXGIAdapter=adapter.cast()?;
 let (mut device,mut context)=(None,None);
 D3D11CreateDevice(&adapter,D3D_DRIVER_TYPE_UNKNOWN,HMODULE::default(),D3D11_CREATE_DEVICE_BGRA_SUPPORT,None,D3D11_SDK_VERSION,Some(&mut device),None,Some(&mut context))?;
 let device=device.unwrap();let ctx=context.unwrap();
 let dup=output.DuplicateOutput(&device)?;
 let mut cursor=Pointer::default();
 let mut deadline=Instant::now();
 let mut stage:Option<ID3D11Texture2D>=None;
 let mut data=Vec::new();
 let mut out=io::stdout().lock();
 let start=Instant::now();let mut count=0;let mut total=Duration::ZERO;
 loop{
  if !bench && Instant::now()<deadline {std::thread::sleep(deadline.saturating_duration_since(Instant::now()))}
  deadline=Instant::now()+Duration::from_micros(16300);
  if bench&&start.elapsed().as_secs()>=6 {break}
  let mut info=DXGI_OUTDUPL_FRAME_INFO::default();let mut resource=None;
  match dup.AcquireNextFrame(500,&mut info,&mut resource){
   Err(e) if e.code()==DXGI_ERROR_WAIT_TIMEOUT=>{
    if !bench&&!data.is_empty(){out.write_all(&data)?;out.flush()?}
    continue
   },
   Err(e)=>return Err(e.into()),Ok(())=>()
  }
  let now=Instant::now();
  cursor.update(&dup,&info)?;
  let tex:ID3D11Texture2D=resource.ok_or("no frame")?.cast()?;
  let mut d=D3D11_TEXTURE2D_DESC::default();tex.GetDesc(&mut d);
  let (w,h)=(d.Width,d.Height);
  if d.Format!=DXGI_FORMAT_B8G8R8A8_UNORM||(w,h)!=(1920,1080){return Err("requires 1080p BGRA".into())}
  if stage.is_none(){
   d.BindFlags=0;d.MiscFlags=0;d.Usage=D3D11_USAGE_STAGING;d.CPUAccessFlags=D3D11_CPU_ACCESS_READ.0 as u32;
   device.CreateTexture2D(&d,None,Some(&mut stage))?;
   data.resize((w*h*3/2) as usize,0);
  }
  let surface=stage.as_ref().unwrap();
  ctx.CopyResource(surface,&tex);dup.ReleaseFrame()?;
  let mut mapped=D3D11_MAPPED_SUBRESOURCE::default();
  ctx.Map(surface,0,D3D11_MAP_READ,0,Some(&mut mapped))?;
  let pitch=mapped.RowPitch as usize;
  // The mapped texture remains owned by D3D11 until Unmap.
  let pixels=std::slice::from_raw_parts(mapped.pData.cast::<u8>(),pitch*h as usize);
  let result=convert(w,h,pitch,pixels,&mut data);
  ctx.Unmap(surface,0);result?;
  cursor.draw(&mut data,w as usize,h as usize);
  total+=now.elapsed();count+=1;
  if !bench{out.write_all(&data)?;out.flush()?}
 }
 eprintln!("frames={} elapsed_ms={} work_us={}",count,start.elapsed().as_millis(),total.as_micros()/count.max(1));
 if count==0{return Err("no frames".into())}
 Ok(())
}
fn main()->Result<()>{
 match std::env::args().nth(1).as_deref(){
  Some("--benchmark")=>unsafe{run(true)},
  Some("--vdd-nv12")=>unsafe{run(false)},
  _=>Err("missing mode".into())
 }
}
#[test]
fn padded_black_frame(){
 let mut buf=vec![0;24];
 convert(4,4,24,&[0;96],&mut buf).unwrap();
 assert_eq!(buf[..16],[16;16]);assert_eq!(buf[16..],[128;8]);
}

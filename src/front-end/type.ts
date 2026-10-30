interface SakuraOption{
  className:string;
  fallSpeed:number;
  maxSize:number;
  minSize:number;
  delay:number;
  colors:Array<SakuraColors>;
};
interface SakuraColors{
  gradientColorStart: string;
    gradientColorEnd: string;
    gradientColorDegree: number;
}
interface Passage{
    title:string;
    cover:string;
    summary:string;
    time:string;
    created_at:string;
};
interface request{
    username:string;
    password:string;
}
interface steamGame{
    appid: number;
    name: string;
    playtime_forever: number;
    img_icon_url: string;
}
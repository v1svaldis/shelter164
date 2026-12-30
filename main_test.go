package main

import (
 "encoding/json"
 "testing"
 "github.com/dop251/goja"
)

func TestEngine(t *testing.T) {
 vm:=goja.New()
 if _,err:=vm.RunString("const packs="+packData+";"+rules);err!=nil{t.Fatal(err)}
 var apply func(string,string,string,int64,string) string
 if err:=vm.ExportTo(vm.Get("run"),&apply);err!=nil{t.Fatal(err)}
 s:=""
 step:=func(key,action string,now int64) {
  t.Helper()
  s=apply(s,key,action,now,"123456")
  var msg struct{Error string}
  if err:=json.Unmarshal([]byte(s),&msg);err!=nil||msg.Error!=""{t.Fatalf("%v %s",err,msg.Error)}
 }
 step("a",`{"op":"create","name":"A","pack":"vanilla","anti":true}`,1)
 for _,key:= range []string{"b","c"} {
  step(key,`{"op":"join","name":"`+key+`"}`,2)
  step(key,`{"op":"ready"}`,3)
 }
 step("a",`{"op":"deal"}`,4)
 step("a",`{"op":"start"}`,5)
 for i:=0;i<40;i++ {
  if gojaEnd(s)==0{break}
  step("",`{"op":"tick"}`,gojaEnd(s))
 }
 var final finaleState
 if err:=json.Unmarshal([]byte(s),&final);err!=nil||final.Phase!="end"||len(final.Results)!=2||len(final.World)==0||len(final.Supplies)==0{t.Fatal("missing results")}
}

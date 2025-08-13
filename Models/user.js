const mongoose = require("mongoose");

const userModal = new mongoose.Schema({

 email:{
    type:String,
    require:true
 },
  password:{
     type:String,
    
  },
  phone:{
      type:String,
      
  },

  userName:{
     type:String,
     
  },
  bussinessName:{
     type:String,
     require:true
  },
  
})

module.exports.userModal = mongoose.model("users", userModal)
// Build the test page from the same dialog, controls and content as the
// regular page. Reuse its static files and keep WebGPU out of its bundle.
export default {
  define:{'import.meta.env.WEBGPU_TEST':'true'},
  build:{copyPublicDir:false,emptyOutDir:false},
  plugins:[{
    name:'sankt-olof-webgpu',enforce:'post',
    transformIndexHtml(html){
      return html.replace('Eine Kirche begehen</title>','WebGPU-Test</title>');
    },
    generateBundle(_,bundle){
      const page=bundle['index.html'];
      if(!page)throw new Error('Filmseite fehlt');
      delete bundle['index.html'];
      page.fileName='webgpu.html';
      bundle[page.fileName]=page;
    }
  }]
};
